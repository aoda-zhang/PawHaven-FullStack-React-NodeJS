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
  useLogin,
  useLogout,
  useRegister,
  useUser,
} from '../auth';
import { authQueryKeys } from '../auth.queryKeys';

vi.mock('../auth.api', () => ({
  getCurrentUser: vi.fn().mockResolvedValue(null),
  postLogin: vi.fn().mockResolvedValue({
    user: {
      userId: 'login-user',
      email: 'login@example.com',
      roles: ['volunteer'],
      status: 'active',
    },
    expires_in: 900,
  }),
  postRegister: vi.fn().mockResolvedValue({
    user: {
      userId: 'register-user',
      email: 'register@example.com',
      roles: ['volunteer'],
      status: 'active',
    },
    expires_in: 900,
  }),
  postLogout: vi.fn().mockResolvedValue(undefined),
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

describe('Auth hooks configured with react-query-auth', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createQueryClient();
    queryClient.setQueryDefaults(['private-data'], {
      meta: { authScoped: true },
    });
    queryClient.setQueryData(['private-data', 'menu'], { items: ['private'] });
    queryClient.setQueryData(['public-data'], { items: ['public'] });
  });

  it('login stores the authenticated user in the canonical current-user cache', async () => {
    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toMatchObject({
      userId: 'login-user',
    });
    expect(queryClient.getQueryState(['private-data', 'menu'])).toBeUndefined();
    expect(queryClient.getQueryData(['public-data'])).toEqual({
      items: ['public'],
    });
  });

  it('registration stores the registered user in the canonical current-user cache', async () => {
    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(credentials);
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toMatchObject({
      userId: 'register-user',
    });
    expect(queryClient.getQueryState(['private-data', 'menu'])).toBeUndefined();
    expect(queryClient.getQueryData(['public-data'])).toEqual({
      items: ['public'],
    });
  });

  it('logout clears the current user and auth-scoped caches only', async () => {
    queryClient.setQueryData(authQueryKeys.current(), {
      userId: 'login-user',
      email: 'login@example.com',
      roles: ['volunteer'],
      status: 'active',
    } satisfies AuthUser);

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync(undefined);
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toBeNull();
    expect(queryClient.getQueryState(['private-data', 'menu'])).toBeUndefined();
    expect(queryClient.getQueryData(['public-data'])).toEqual({
      items: ['public'],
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

    const wrapper = createWrapper(queryClient);
    render(
      <AuthLoader renderLoading={() => <div>Loading session</div>}>
        <div>Portal content</div>
      </AuthLoader>,
      { wrapper },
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

  it('useUser reads the same current-user query cache', async () => {
    queryClient.setQueryDefaults(authQueryKeys.current(), {
      staleTime: Infinity,
    });
    queryClient.setQueryData(authQueryKeys.current(), {
      userId: 'cached-user',
      email: 'cached@example.com',
      roles: ['volunteer'],
      status: 'active',
    });

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.data).toMatchObject({ userId: 'cached-user' });
    });
  });
});
