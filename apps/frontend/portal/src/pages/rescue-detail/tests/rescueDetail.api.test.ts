import { describe, expect, it, vi } from 'vitest';

import { followAnimal, getRescueDetail } from '../api/rescueDetail.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

describe('rescue detail API response contracts', () => {
  it('rejects malformed rescue detail data', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({});

    await expect(getRescueDetail('PAW-0001')).rejects.toThrow();
    expect(apiClient.get).toHaveBeenCalledWith('/core/rescues/PAW-0001');
  });

  it('rejects malformed follow results', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({});

    await expect(followAnimal('PAW-0001')).rejects.toThrow();
    expect(apiClient.post).toHaveBeenCalledWith('/core/animal-follow/PAW-0001');
  });
});
