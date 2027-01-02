import { describe, expect, it, vi } from 'vitest';

import { fetchRescueCases } from '../api/rescueCases.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

describe('rescue cases API response contract', () => {
  it('rejects malformed list items instead of returning unchecked rescue data', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce([{}]);

    await expect(fetchRescueCases()).rejects.toThrow();
    expect(apiClient.get).toHaveBeenCalledWith('/core/rescues', undefined);
  });
});
