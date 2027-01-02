import { describe, expect, it, vi } from 'vitest';

import { getHomeData } from '../api/home.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

describe('home API response contract', () => {
  it('rejects malformed backend data instead of exposing an unchecked home model', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({});

    await expect(getHomeData()).rejects.toThrow();
    expect(apiClient.get).toHaveBeenCalledWith('core/home');
  });
});
