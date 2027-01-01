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

import { AuthLoader, useLogin, useLogout, useRegister, useUser } from '../auth';
import { authQueryKeys } from '../auth.queryKeys';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';

vi.mock('../auth.api', () => ({
  getCurrentUser: vi.fn().mockResolvedValue(null),
  login: vi.fn().mockResolvedValue({
    userId: 'login-user',
    email: 'login@example.com',
    roles: ['volunteer'],
    status: 'active',
  }),
  register: vi.fn().mockResolvedValue({
    userId: 'register-user',
    email: 'register@example.com',
    roles: ['volunteer'],
    status: 'active',
  }),
  logout: vi.fn().mockResolvedValue(undefined),
}));

const credentials = {
  email: 'person@example.com',
  password: 'Pass1+',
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
  });

  it('login stores the authenticated user in the current-user query cache', async () => {
    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser())).toMatchObject(
      { userId: 'login-user' },
    );
  });

  it('registration stores the registered user in the current-user query cache', async () => {
    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser())).toMatchObject(
      { userId: 'register-user' },
    );
  });

  it('logout clears the current-user cache after the API succeeds', async () => {
    queryClient.setQueryData(authQueryKeys.currentUser(), {
      userId: 'login-user',
      email: 'login@example.com',
      roles: ['volunteer'],
      status: 'active',
    } satisfies AuthUser);

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(queryClient.getQueryData(authQueryKeys.currentUser())).toBeNull();
  });

  it('logout removes persisted bootstrap data from the previous session', async () => {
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
    queryClient.setQueryDefaults(authQueryKeys.currentUser(), {
      staleTime: Infinity,
    });
    queryClient.setQueryData(authQueryKeys.currentUser(), {
      userId: 'cached-user',
      email: 'cached@example.com',
      roles: ['volunteer'],
      status: 'active',
    } satisfies AuthUser);

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.data).toMatchObject({ userId: 'cached-user' });
    });
  });

  it('AuthLoader waits for the current-user query before rendering children', async () => {
    const { getCurrentUser } = await import('../auth.api');
    let resolveUser: (user: AuthUser | null) => void = () => {};

    vi.mocked(getCurrentUser).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveUser = resolve;
        }),
    );

    render(
      <AuthLoader renderLoading={() => <div>Loading session</div>}>
        <div>Portal content</div>
      </AuthLoader>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(screen.getByText('Loading session')).toBeInTheDocument();
    expect(screen.queryByText('Portal content')).not.toBeInTheDocument();

    await act(async () => {
      resolveUser(null);
    });

    await waitFor(() => {
      expect(screen.getByText('Portal content')).toBeInTheDocument();
    });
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
});
