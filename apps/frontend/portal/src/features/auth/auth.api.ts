import {
  AuthUserSchema,
  SessionSchema,
  type AuthUser,
  type CredentialsDto,
  type SessionDto,
} from '@pawhaven/shared/types';

import { apiClient } from '@/shared/utils/apiClient';

const UNAUTHORIZED_STATUS = 401;

const isUnauthorized = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === UNAUTHORIZED_STATUS;

/**
 * The backend session is the source of truth. A 401 means there is no
 * authenticated session; authorization and infrastructure errors remain errors.
 */
export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const data = await apiClient.get<unknown>('/auth/me');
    return AuthUserSchema.parse(data);
  } catch (error) {
    if (isUnauthorized(error)) {
      return null;
    }

    throw error;
  }
};

export const postLogin = async (
  credentials: CredentialsDto,
): Promise<SessionDto> => {
  const data = await apiClient.post<unknown>('/auth/login', credentials);
  return SessionSchema.parse(data);
};

export const postRegister = async (
  credentials: CredentialsDto,
): Promise<SessionDto> => {
  const data = await apiClient.post<unknown>('/auth/register', credentials);
  return SessionSchema.parse(data);
};

export const postLogout = async (): Promise<void> => {
  await apiClient.post<unknown>('/auth/logout');
};
