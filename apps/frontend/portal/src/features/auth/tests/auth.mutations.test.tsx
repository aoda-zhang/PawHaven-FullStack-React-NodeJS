import '@testing-library/jest-dom/vitest';

import type { AuthUser } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLogin, useLogout, useRegister } from '../auth.mutations';
import { currentUserQueryOptions } from '../auth.queries';
import { authQueryKeys } from '../auth.queryKeys';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';

vi.mock('../auth.api', () => ({
  getCurrentUser: vi.fn().mockResolvedValue(null),
  postLogin: vi.fn().mockResolvedValue({
    user: { userId: 'u-123', email: 'test@test.com', roles: [] },
    expires_in: 900,
    session_expires_at: 1234567890,
  }),
  postLogout: vi.fn().mockResolvedValue(undefined),
  postRegister: vi.fn().mockResolvedValue({
    user: { userId: 'u-456', email: 'new@test.com', roles: [] },
    expires_in: 900,
    session_expires_at: 1234567890,
  }),
}));

const authScopedQueryKey = ['auth-scoped-cache', 'data'] as const;

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = 'AuthMutationTestWrapper';
  return Wrapper;
};

describe('Auth mutations — session cache handoff', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryDefaults(['auth-scoped-cache'], {
      meta: { authScoped: true },
    });
    queryClient.setQueryData(authScopedQueryKey, { menus: [] });
    queryClient.setQueryData(sharedQueryKeys.home.all(), { heroStats: {} });
    queryClient.setQueryData(sharedQueryKeys.rescueCases.all(), {});
  });

  it('login caches the authenticated user and removes auth-scoped cache data', async () => {
    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'test@test.com',
        password: 'x',
      });
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toMatchObject({
      userId: 'u-123',
    });
    expect(queryClient.getQueryState(authScopedQueryKey)).toBeUndefined();
    expect(queryClient.getQueryData(sharedQueryKeys.home.all())).toEqual({
      heroStats: {},
    });
    expect(queryClient.getQueryData(sharedQueryKeys.rescueCases.all())).toEqual(
      {},
    );
  });

  it('registration caches the new user and preserves public page caches', async () => {
    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'new@test.com',
        password: 'x',
      });
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toMatchObject({
      userId: 'u-456',
    });
    expect(queryClient.getQueryState(authScopedQueryKey)).toBeUndefined();
    expect(queryClient.getQueryData(sharedQueryKeys.home.all())).toEqual({
      heroStats: {},
    });
    expect(queryClient.getQueryData(sharedQueryKeys.rescueCases.all())).toEqual(
      {},
    );
  });

  it('logout cancels an in-flight current-user request and clears only session-scoped data', async () => {
    let resolveCurrentUser: (value: AuthUser) => void = () => {};
    const currentUserRequest = new Promise<AuthUser>((resolve) => {
      resolveCurrentUser = resolve;
    });
    const pendingQuery = queryClient.fetchQuery({
      ...currentUserQueryOptions(),
      queryFn: () => currentUserRequest,
    });
    const pendingQuerySettled = pendingQuery.catch(() => undefined);

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(queryClient.getQueryData(authQueryKeys.current())).toBeNull();

    resolveCurrentUser({
      userId: 'u-123',
      email: 'test@test.com',
      roles: [],
      status: 'pending',
    });
    await currentUserRequest;
    await pendingQuerySettled;

    expect(queryClient.getQueryData(authQueryKeys.current())).toBeNull();
    expect(queryClient.getQueryState(authScopedQueryKey)).toBeUndefined();
    expect(queryClient.getQueryData(sharedQueryKeys.home.all())).toEqual({
      heroStats: {},
    });
    expect(queryClient.getQueryData(sharedQueryKeys.rescueCases.all())).toEqual(
      {},
    );
  });
});
