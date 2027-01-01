import {
  AuthUserSchema,
  SessionSchema,
  type AuthUser,
  type CredentialsDto,
  type SessionDto,
} from '@pawhaven/shared/types';
import type { ApiErrorInfo } from '@pawhaven/frontend-core';

import { apiClient } from '@/shared/utils/apiClient';

const isUnauthorizedError = (error: unknown): error is Error & ApiErrorInfo =>
  error instanceof Error &&
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === 401;

/**
 * The backend's HttpOnly-cookie session is authoritative.
 * A 401 means the visitor is anonymous; all other failures remain errors.
 */
export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const data = await apiClient.get<unknown>('/auth/me');
    return AuthUserSchema.parse(data);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return null;
    }

    throw error;
  }
};

export const login = async (
  credentials: CredentialsDto,
): Promise<AuthUser> => {
  const data = await apiClient.post<unknown>('/auth/login', credentials);
  const session: SessionDto = SessionSchema.parse(data);
  return session.user;
};

export const register = async (
  credentials: CredentialsDto,
): Promise<AuthUser> => {
  const data = await apiClient.post<unknown>('/auth/register', credentials);
  const session: SessionDto = SessionSchema.parse(data);
  return session.user;
};

export const logout = async (): Promise<void> => {
  await apiClient.post<unknown>('/auth/logout');
};
