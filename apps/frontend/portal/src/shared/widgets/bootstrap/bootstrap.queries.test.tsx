import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBootstrapData } from './bootstrap.api';
import { bootstrapQueryKeys, type BootstrapScope } from './bootstrap.queryKeys';
import {
  bootstrapQueryOptions,
  useBootstrapQuery,
  useSuspenseBootstrapQuery,
} from './bootstrap.queries';

vi.mock('./bootstrap.api', () => ({
  getBootstrapData: vi.fn(),
}));

const bootstrapData = {
  menus: [],
  permissions: ['rescue:read'],
};

const scope: BootstrapScope = {
  userID: 'user-1',
  menuUpdateAt: '2026-12-27T00:00:00.000Z',
};

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

describe('bootstrap query workflow', () => {
  beforeEach(() => {
    vi.mocked(getBootstrapData).mockReset();
    vi.mocked(getBootstrapData).mockResolvedValue(bootstrapData);
  });

  it('creates a persistent query option with and without a user scope', async () => {
    const unscopedOptions = bootstrapQueryOptions();
    const scopedOptions = bootstrapQueryOptions(scope);
    const queryFn = scopedOptions.queryFn;

    expect(unscopedOptions.queryKey).toEqual(['bootstrap', 'data']);
    expect(scopedOptions.queryKey).toEqual(['bootstrap', 'data', scope]);
    expect(scopedOptions.staleTime).toBe(Infinity);
    expect(scopedOptions.meta).toEqual({ persist: true });

    if (!queryFn) {
      throw new Error('Expected bootstrap query function to be defined');
    }

    await expect(queryFn({} as never)).resolves.toEqual(bootstrapData);
  });

  it('loads bootstrap data through the regular query hook', async () => {
    const queryClient = createQueryClient();
    const { result } = renderHook(() => useBootstrapQuery(scope), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(bootstrapData);
    });
    expect(getBootstrapData).toHaveBeenCalledTimes(1);
    queryClient.clear();
  });

  it('loads unscoped bootstrap data when no scope is supplied', async () => {
    const queryClient = createQueryClient();
    const { result } = renderHook(() => useBootstrapQuery(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(bootstrapData);
    });
    expect(getBootstrapData).toHaveBeenCalledTimes(1);
    queryClient.clear();
  });

  it('supports caller query options on the regular query hook', async () => {
    const queryClient = createQueryClient();
    const { result } = renderHook(
      () => useBootstrapQuery(scope, { staleTime: 123 }),
      {
        wrapper: createWrapper(queryClient),
      },
    );

    await waitFor(() => {
      expect(result.current.data).toEqual(bootstrapData);
    });
    expect(result.current.dataUpdatedAt).toBeGreaterThan(0);
    queryClient.clear();
  });

  it('reads unscoped cached data through the suspense query hook', () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(bootstrapQueryKeys.data(), bootstrapData);

    const { result } = renderHook(() => useSuspenseBootstrapQuery(), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.data).toEqual(bootstrapData);
    queryClient.clear();
  });

  it('uses default options for the suspense query hook', () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(bootstrapQueryKeys.data(scope), bootstrapData);

    const { result } = renderHook(() => useSuspenseBootstrapQuery(scope), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.data).toEqual(bootstrapData);
    queryClient.clear();
  });

  it('reads cached bootstrap data through the suspense query hook', () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(bootstrapQueryKeys.data(scope), bootstrapData);

    const { result } = renderHook(
      () => useSuspenseBootstrapQuery(scope, { staleTime: 456 }),
      {
        wrapper: createWrapper(queryClient),
      },
    );

    expect(result.current.data).toEqual(bootstrapData);
    queryClient.clear();
  });
});
