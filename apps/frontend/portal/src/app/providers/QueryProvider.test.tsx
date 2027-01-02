// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { QueryClient, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { QueryProvider } from './QueryProvider';

const mocks = vi.hoisted(() => ({
  queryClient: null as QueryClient | null,
}));

vi.mock('./queryClient', () => ({
  getQueryClient: () => mocks.queryClient!,
}));

vi.mock('@/shared/hooks/useIsStableEnv', () => ({
  useIsStableEnv: () => true,
}));

const SeedQueryCache = () => {
  const persistedQuery = useQuery({
    queryKey: ['persisted'],
    queryFn: async () => ({ value: 'keep-on-reload' }),
    meta: { persist: true },
  });
  const transientQuery = useQuery({
    queryKey: ['transient'],
    queryFn: async () => ({ value: 'session-only' }),
    meta: { persist: false },
  });

  return (
    <>
      <p>{persistedQuery.data?.value}</p>
      <p>{transientQuery.data?.value}</p>
    </>
  );
};

describe('QueryProvider persistence user journey', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('persists only queries explicitly marked as safe to persist', async () => {
    render(
      <QueryProvider>
        <SeedQueryCache />
      </QueryProvider>,
    );

    expect(await screen.findByText('keep-on-reload')).toBeInTheDocument();
    expect(await screen.findByText('session-only')).toBeInTheDocument();

    await waitFor(
      () => {
        const serialized = localStorage.getItem('PAWHAVEN_DATA_PERSIST');
        expect(serialized).not.toBeNull();

        const persistedClient = JSON.parse(serialized!);
        const persistedKeys = persistedClient.clientState.queries.map(
          (query: { queryKey: unknown[] }) => query.queryKey[0],
        );

        expect(persistedKeys).toContain('persisted');
        expect(persistedKeys).not.toContain('transient');
      },
      { timeout: 10_000 },
    );
  });
});
