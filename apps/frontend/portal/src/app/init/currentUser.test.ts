import { beforeEach, describe, expect, it, vi } from 'vitest';

import { currentUserQueryOptions, fetchCurrentUser } from './currentUser';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('currentUserQueryOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('treats an unauthenticated 401 as an anonymous session', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      Object.assign(new Error('Unauthorized'), { status: 401 }),
    );

    await expect(fetchCurrentUser()).resolves.toBeNull();
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
  });

  it('does not convert server and network errors into anonymous sessions', async () => {
    const error = Object.assign(new Error('Service unavailable'), {
      status: 503,
    });
    vi.mocked(apiClient.get).mockRejectedValueOnce(error);

    await expect(currentUserQueryOptions().queryFn()).rejects.toBe(error);
  });

  it('uses a stable session-scoped query key without a user id', () => {
    expect(currentUserQueryOptions().queryKey).toEqual(['auth', 'current']);
  });
});
