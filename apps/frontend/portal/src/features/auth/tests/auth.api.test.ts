import { AuthUserSchema, SessionSchema } from '@pawhaven/shared/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCurrentUser, login, logout, register } from '../auth.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const user = {
  userId: 'user-123',
  email: 'person@example.com',
  roles: ['volunteer'],
  status: 'active',
};

const session = {
  user,
  expires_in: 900,
  session_expires_at: 1_800_000_000,
};

describe('Auth API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when the current session is unauthorized', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      Object.assign(new Error('Unauthorized'), { status: 401 }),
    );

    await expect(getCurrentUser()).resolves.toBeNull();
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
  });

  it('validates the current-user response', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(user);

    await expect(getCurrentUser()).resolves.toEqual(
      AuthUserSchema.parse(user),
    );
  });

  it('preserves current-user schema validation errors', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ userId: 'invalid-user' });

    await expect(getCurrentUser()).rejects.toThrow();
  });

  it.each([403, 500])(
    'does not treat HTTP %i as an anonymous session',
    async (status) => {
      const error = Object.assign(new Error('Request failed'), { status });
      vi.mocked(apiClient.get).mockRejectedValueOnce(error);

      await expect(getCurrentUser()).rejects.toBe(error);
    },
  );

  it('validates login and registration session responses and returns the user', async () => {
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce(session);

    await expect(
      login({ email: 'person@example.com', password: 'Pass1+' }),
    ).resolves.toEqual(SessionSchema.parse(session).user);
    await expect(
      register({ email: 'person@example.com', password: 'Pass1+' }),
    ).resolves.toEqual(SessionSchema.parse(session).user);

    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      '/auth/login',
      { email: 'person@example.com', password: 'Pass1+' },
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      '/auth/register',
      { email: 'person@example.com', password: 'Pass1+' },
    );
  });

  it('completes logout without exposing the response payload', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ message: 'Logged out' });

    await expect(logout()).resolves.toBeUndefined();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout');
  });
});
