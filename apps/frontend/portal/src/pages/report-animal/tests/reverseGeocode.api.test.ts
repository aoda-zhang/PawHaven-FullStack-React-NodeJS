import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reverseGeocode } from '../api/reverseGeocode.api';

import { apiClient } from '@/shared/lib/api-client/apiClient';

vi.mock('@/shared/lib/api-client/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('reverseGeocode', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it('requests a localized address and validates the response', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ address: 'Berlin' });

    await expect(reverseGeocode(52.52, 13.405, 'de-DE')).resolves.toBe(
      'Berlin',
    );
    expect(apiClient.get).toHaveBeenCalledWith('/core/geocode/reverse', {
      lat: 52.52,
      lon: 13.405,
      lang: 'de-DE',
    });
  });

  it('rejects malformed geocoding responses', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ address: 123 });

    await expect(reverseGeocode(52.52, 13.405)).rejects.toMatchObject({
      name: 'ZodError',
    });
  });
});
