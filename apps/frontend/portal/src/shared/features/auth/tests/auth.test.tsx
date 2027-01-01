import '@testing-library/jest-dom/vitest';

import type { AuthUser } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AuthLoader,
  authQueryKeys,
  useLogin,
  useLogout,
  useRegister,
  useUser,
} from '../auth';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const user = {
  userId: 'login-user',
  email: 'login@example.com',
  roles: ['volunteer'],
  status: 'active',
} satisfies AuthUser;

const session = {
  user,
  expires_in: 900,
  session_expires_at: 1_800_000_000,
};

const credentials = {
  email: 'person@example.com',
  password: 'Pass1+',
};

const unauthorized = () =>
  Object.assign(new Error('Unauthorized'), { status: 401 });

const createDeferred = <T,>() => {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = 'AuthTestWrapper';
  return Wrapper;
};

describe('Auth hooks using TanStack Query', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createQueryClient();
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockRejectedValue(unauthorized());
    vi.mocked(apiClient.post).mockResolvedValue(session);
  });

  it('login stores the authenticated user in the current-user query cache', async () => {
    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(user);
  });

  it('registration stores the registered user in the current-user query cache', async () => {
    const registeredUser = { ...user, userId: 'register-user' };
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      ...session,
      user: registeredUser,
    });

    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(
      registeredUser,
    );
  });

  it('logout clears the current-user cache after the API succeeds', async () => {
    queryClient.setQueryData(authQueryKeys.currentUser, user);

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
  });

  it('logout removes persisted data from the previous session', async () => {
    const bootstrapKey = [
      'bootstrap',
      'data',
      { userID: 'login-user', menuUpdateAt: '' },
    ] as const;
    queryClient.setQueryData(bootstrapKey, { menus: [] });
    queryClient.setQueryData(sharedQueryKeys.rescueCases.all(), { items: [] });
    queryClient.setQueryData(sharedQueryKeys.home.all(), { data: [] });

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(queryClient.getQueryState(bootstrapKey)).toBeUndefined();
    expect(
      queryClient.getQueryState(sharedQueryKeys.rescueCases.all()),
    ).toBeUndefined();
    expect(
      queryClient.getQueryState(sharedQueryKeys.home.all()),
    ).toBeUndefined();
  });

  it('useUser reads the current-user query cache', async () => {
    queryClient.setQueryDefaults(authQueryKeys.currentUser, {
      staleTime: Infinity,
    });
    queryClient.setQueryData(authQueryKeys.currentUser, user);

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(user);
    });
  });

  it('AuthLoader waits for the current-user query before rendering children', async () => {
    render(
      <AuthLoader renderLoading={() => <div>Loading session</div>}>
        <div>Portal content</div>
      </AuthLoader>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(screen.getByText('Loading session')).toBeInTheDocument();
    expect(await screen.findByText('Portal content')).toBeInTheDocument();
  });

  it('AuthLoader renders its unauthenticated fallback when provided', async () => {
    render(
      <AuthLoader
        renderLoading={() => <div>Loading session</div>}
        renderUnauthenticated={() => <div>Sign in required</div>}
      >
        <div>Portal content</div>
      </AuthLoader>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByText('Sign in required')).toBeInTheDocument();
    expect(screen.queryByText('Portal content')).not.toBeInTheDocument();
  });

  it('a late current-user response cannot overwrite a successful login', async () => {
    const pendingCurrentUser = createDeferred<unknown>();
    vi.mocked(apiClient.get).mockImplementationOnce(
      () => pendingCurrentUser.promise,
    );

    renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
    });

    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });
    pendingCurrentUser.resolve({ ...user, userId: 'stale-user' });

    await waitFor(() => {
      expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(user);
    });
  });

  it('a late current-user response cannot overwrite a successful registration', async () => {
    const pendingCurrentUser = createDeferred<unknown>();
    const registeredUser = { ...user, userId: 'register-user' };
    vi.mocked(apiClient.get).mockImplementationOnce(
      () => pendingCurrentUser.promise,
    );
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      ...session,
      user: registeredUser,
    });

    renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
    });

    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });
    pendingCurrentUser.resolve({ ...user, userId: 'stale-user' });

    await waitFor(() => {
      expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(
        registeredUser,
      );
    });
  });

  it('a late current-user response cannot restore a user after logout', async () => {
    const pendingCurrentUser = createDeferred<unknown>();
    vi.mocked(apiClient.get).mockImplementationOnce(
      () => pendingCurrentUser.promise,
    );
    queryClient.setQueryData(authQueryKeys.currentUser, user);

    renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });
    pendingCurrentUser.resolve(user);

    await waitFor(() => {
      expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
    });
  });
});
