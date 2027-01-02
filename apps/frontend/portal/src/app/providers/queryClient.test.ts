// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';
import { authQueryKeys } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/features/bootstrap/bootstrap.queryKeys';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  pathname: '/private',
  search: '?tab=cases',
}));

vi.mock('@/config', () => ({
  loadConfig: () => ({
    query: {
      refetchOnReconnect: false,
      refetchOnWindowFocus: true,
      staleTime: 12_000,
      gcTime: 34_000,
    },
  }),
}));

vi.mock('@pawhaven/ui', () => ({
  notificationType: { info: 'info' },
  showToast: vi.fn(),
}));

const unauthorizedError = () =>
  Object.assign(new Error('Unauthorized'), {
    type: 'AUTH',
    status: 401,
    code: 'AUTH_REQUIRED',
  });

const triggerUnauthorizedQuery = async () => {
  const { getQueryClient } = await import('./queryClient');
  const client = getQueryClient();

  await expect(
    client.fetchQuery({
      queryKey: ['test', 'unauthorized-request'],
      queryFn: async () => {
        throw unauthorizedError();
      },
      retry: false,
    }),
  ).rejects.toThrow('Unauthorized');

  return client;
};

describe('application query client unauthorized journey', () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.replace.mockReset();
    mocks.pathname = '/private';
    mocks.search = '?tab=cases';
    vi.stubGlobal('window', {
      document,
      navigator,
      localStorage,
      sessionStorage,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      location: {
        get pathname() {
          return mocks.pathname;
        },
        get search() {
          return mocks.search;
        },
        replace: mocks.replace,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('clears session-scoped data and redirects after an API 401', async () => {
    const { getQueryClient } = await import('./queryClient');
    const client = getQueryClient();

    expect(getQueryClient()).toBe(client);
    expect(client.getDefaultOptions().queries).toMatchObject({
      refetchOnReconnect: false,
      refetchOnWindowFocus: true,
      staleTime: 12_000,
      gcTime: 34_000,
    });

    client.setQueryData(authQueryKeys.currentUser, { userId: 'user-1' });
    client.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    client.setQueryData(rescueCasesQueryKeys.list(), []);
    client.setQueryData(
      bootstrapQueryKeys.data({ userId: 'user-1', menuUpdateAt: '' }),
      { menus: [] },
    );

    await triggerUnauthorizedQuery();

    await vi.waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith(
        '/auth/login?redirect=%2Fprivate%3Ftab%3Dcases',
      );
      expect(client.getQueryData(authQueryKeys.currentUser)).toBeNull();
    });

    expect(client.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(client.getQueryState(rescueCasesQueryKeys.list())).toBeUndefined();
    expect(
      client.getQueryCache().find({ queryKey: bootstrapQueryKeys.all() }),
    ).toBeUndefined();
  });

  it.each(['/auth/login', '/auth/register'])(
    'does not create a redirect loop when a 401 occurs on %s',
    async (pathname) => {
      mocks.pathname = pathname;

      const client = await triggerUnauthorizedQuery();

      await vi.waitFor(() => {
        expect(client.getQueryData(authQueryKeys.currentUser)).toBeNull();
      });
      expect(mocks.replace).not.toHaveBeenCalled();
    },
  );
});
