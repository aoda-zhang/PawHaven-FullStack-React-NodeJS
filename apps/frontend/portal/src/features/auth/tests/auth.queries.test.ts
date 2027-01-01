import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCurrentUser } from '../auth.api';
import { currentUserQueryOptions } from '../auth.queries';
import { authQueryKeys } from '../auth.queryKeys';

import { apiClient } from '@/shared/lib/api-client/apiClient';

vi.mock('@/shared/lib/api-client/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('current user query', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('treats an unauthenticated 401 as an anonymous session', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      Object.assign(new Error('Unauthorized'), { status: 401 }),
    );

    await expect(getCurrentUser()).resolves.toBeNull();
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
  });

  it('preserves server errors as unavailable session results', async () => {
    const error = Object.assign(new Error('Service unavailable'), {
      status: 503,
    });
    vi.mocked(apiClient.get).mockRejectedValueOnce(error);

    await expect(getCurrentUser()).rejects.toBe(error);
  });

  it('uses a stable session-scoped key without a client-provided user id', () => {
    expect(currentUserQueryOptions().queryKey).toEqual(['auth', 'current']);
    expect(authQueryKeys.current()).toEqual(['auth', 'current']);
  });

  it('retries transient network and server errors a bounded number of times', () => {
    const { retry } = currentUserQueryOptions();

    expect(typeof retry).toBe('function');
    if (typeof retry !== 'function') {
      return;
    }

    expect(
      retry(0, Object.assign(new Error('Network error'), { status: null })),
    ).toBe(true);
    expect(
      retry(0, Object.assign(new Error('Unavailable'), { status: 503 })),
    ).toBe(true);
    expect(
      retry(1, Object.assign(new Error('Unavailable'), { status: 503 })),
    ).toBe(true);
    expect(
      retry(2, Object.assign(new Error('Unavailable'), { status: 503 })),
    ).toBe(false);
    expect(
      retry(0, Object.assign(new Error('Bad request'), { status: 400 })),
    ).toBe(false);
    expect(
      retry(0, Object.assign(new Error('Invalid status'), { status: 600 })),
    ).toBe(false);
  });
});
