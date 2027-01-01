import type { AuthUser } from '@pawhaven/shared/types';
import {
  SessionSchema,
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

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    return await apiClient.get<AuthUser>('/auth/me');
  } catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
};

export const postLogin = async (
  loginRequest: CredentialsDto,
): Promise<SessionDto> => {
  const data = await apiClient.post<unknown>('/auth/login', loginRequest);
  return SessionSchema.parse(data);
};

export const postRegister = async (
  registerRequest: CredentialsDto,
): Promise<SessionDto> => {
  const data = await apiClient.post<unknown>('/auth/register', registerRequest);
  return SessionSchema.parse(data);
};

export const postLogout = async (): Promise<{ message: string }> => {
  return apiClient.post<{ message: string }>('/auth/logout');
};
