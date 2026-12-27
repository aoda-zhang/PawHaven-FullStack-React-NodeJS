import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBootstrapData } from './bootstrap.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);

describe('bootstrap api', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('requests and validates bootstrap data', async () => {
    const bootstrapData = {
      menus: [],
      permissions: ['rescue:read'],
    };
    mockedGet.mockResolvedValue(bootstrapData);

    await expect(getBootstrapData()).resolves.toEqual(bootstrapData);
    expect(mockedGet).toHaveBeenCalledExactlyOnceWith('core/bootstrap');
  });

  it('rejects an invalid bootstrap response', async () => {
    mockedGet.mockResolvedValue({
      menus: [],
      permissions: [1],
    });

    await expect(getBootstrapData()).rejects.toThrow();
  });
});
