import { AuthUserSchema, SessionSchema } from '@pawhaven/shared/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getCurrentUser,
  postLogin,
  postLogout,
  postRegister,
} from '../auth.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const validUser = {
  userId: 'user-123',
  email: 'person@example.com',
  roles: ['volunteer'],
  status: 'active',
};

const validSession = {
  user: validUser,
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
    vi.mocked(apiClient.get).mockResolvedValueOnce(validUser);

    await expect(getCurrentUser()).resolves.toEqual(
      AuthUserSchema.parse(validUser),
    );
  });

  it('does not treat forbidden responses as anonymous sessions', async () => {
    const error = Object.assign(new Error('Forbidden'), { status: 403 });
    vi.mocked(apiClient.get).mockRejectedValueOnce(error);

    await expect(getCurrentUser()).rejects.toBe(error);
  });

  it('preserves current-user network and server errors', async () => {
    const error = Object.assign(new Error('Service unavailable'), {
      status: 503,
    });
    vi.mocked(apiClient.get).mockRejectedValueOnce(error);

    await expect(getCurrentUser()).rejects.toBe(error);
  });

  it('validates login and registration session responses', async () => {
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce(validSession)
      .mockResolvedValueOnce(validSession);

    await expect(
      postLogin({ email: 'person@example.com', password: 'Password1+' }),
    ).resolves.toEqual(SessionSchema.parse(validSession));
    await expect(
      postRegister({ email: 'person@example.com', password: 'Password1+' }),
    ).resolves.toEqual(SessionSchema.parse(validSession));

    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      '/auth/login',
      { email: 'person@example.com', password: 'Password1+' },
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      '/auth/register',
      { email: 'person@example.com', password: 'Password1+' },
    );
  });

  it('completes logout without exposing a response payload', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ message: 'Logged out' });

    await expect(postLogout()).resolves.toBeUndefined();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout');
  });
});
