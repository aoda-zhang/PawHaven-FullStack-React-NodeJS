import '@testing-library/jest-dom/vitest';

import type { AuthUser } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  authQueryKeys,
  useLogin,
  useLogout,
  useRegister,
  useUser,
} from '../api';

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

  it('logout publishes the anonymous state to active current-user observers', async () => {
    queryClient.setQueryDefaults(authQueryKeys.currentUser, {
      staleTime: Infinity,
    });
    queryClient.setQueryData(authQueryKeys.currentUser, user);

    const { result: userResult } = renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });
    const { result: logoutResult } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await logoutResult.current.mutateAsync();
    });

    await waitFor(() => {
      expect(userResult.current.data).toBeNull();
    });
    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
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
    await act(async () => {
      pendingCurrentUser.resolve({ ...user, userId: 'stale-user' });
      await pendingCurrentUser.promise;
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(user);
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
    await act(async () => {
      pendingCurrentUser.resolve({ ...user, userId: 'stale-user' });
      await pendingCurrentUser.promise;
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toEqual(
      registeredUser,
    );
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
    await act(async () => {
      pendingCurrentUser.resolve(user);
      await pendingCurrentUser.promise;
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
  });
});
