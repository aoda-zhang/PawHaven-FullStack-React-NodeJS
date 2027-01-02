import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bootstrapQueryOptions } from '../bootstrap.queries';
import { bootstrapQueryKeys } from '../bootstrap.queryKeys';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

describe('bootstrap query contract', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it('uses the scoped key and persists bootstrap data without time-based staleness', async () => {
    const scope = {
      userId: 'user-1',
      menuUpdateAt: '2026-09-16T10:00:00.000Z',
    };
    const payload = {
      menus: [],
      permissions: ['rescue:read'],
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce(payload);
    const options = bootstrapQueryOptions(scope);

    expect(options.queryKey).toEqual(bootstrapQueryKeys.data(scope));
    expect(options.staleTime).toBe(Infinity);
    expect(options.meta).toEqual({ persist: true });

    const queryClient = new QueryClient();
    await expect(queryClient.fetchQuery(options)).resolves.toEqual(payload);
    expect(apiClient.get).toHaveBeenCalledWith('core/bootstrap');
  });
});
