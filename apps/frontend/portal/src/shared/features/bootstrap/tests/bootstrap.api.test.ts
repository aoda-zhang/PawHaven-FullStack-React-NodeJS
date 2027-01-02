import { describe, expect, it, vi } from 'vitest';

import { getBootstrapData } from '../bootstrap.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

describe('bootstrap API response contract', () => {
  it('rejects malformed permission data instead of exposing an unchecked bootstrap model', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({});

    await expect(getBootstrapData()).rejects.toThrow();
    expect(apiClient.get).toHaveBeenCalledWith('core/bootstrap');
  });
});
