import type { AuthUser } from '@pawhaven/shared/types';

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
    if (isUnauthorized(error)) {
      return null;
    }
    throw error;
  }
};
