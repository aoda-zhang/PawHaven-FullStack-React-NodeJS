import { AuthUserSchema } from '@pawhaven/shared/types';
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

  it('validates the current-user response at the API boundary', async () => {
    const user = {
      userId: 'u-123',
      email: 'test@test.com',
      roles: [],
      status: 'pending',
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce(user);

    await expect(getCurrentUser()).resolves.toEqual(AuthUserSchema.parse(user));
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
  });

  it('rejects an invalid current-user response', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ userId: 123 });

    await expect(getCurrentUser()).rejects.toMatchObject({ name: 'ZodError' });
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

  it('retries only transient network and server errors with a bounded limit', () => {
    const { retry } = currentUserQueryOptions();

    expect(typeof retry).toBe('function');
    if (typeof retry !== 'function') {
      return;
    }

    expect(retry(0, { type: 'NETWORK', status: null, code: null })).toBe(true);
    expect(
      retry(0, { type: 'UNKNOWN', status: null, code: 'ECONNABORTED' }),
    ).toBe(true);
    expect(retry(0, { type: 'UNKNOWN', status: null, code: 'ETIMEDOUT' })).toBe(
      true,
    );
    expect(retry(0, { type: 'UNKNOWN', status: 408, code: null })).toBe(true);
    expect(retry(0, { type: 'RATELIMIT', status: 429, code: null })).toBe(true);
    expect(retry(0, { type: 'SERVER', status: 503, code: null })).toBe(true);
    expect(retry(1, { type: 'SERVER', status: 503, code: null })).toBe(true);
    expect(retry(2, { type: 'SERVER', status: 503, code: null })).toBe(false);
    expect(retry(0, { type: 'BADREQUEST', status: 400, code: null })).toBe(
      false,
    );
    expect(retry(0, { type: 'AUTH', status: 401, code: null })).toBe(false);
    expect(retry(0, { type: 'PERMISSION', status: 403, code: null })).toBe(
      false,
    );
    expect(retry(0, { type: 'AUTH', status: 401, code: null })).toBe(false);
    expect(retry(0, { type: 'PERMISSION', status: 403, code: null })).toBe(
      false,
    );
    expect(retry(0, { type: 'UNKNOWN', status: 600, code: null })).toBe(false);
    expect(retry(0, new Error('Schema validation failed'))).toBe(false);
  });
});
