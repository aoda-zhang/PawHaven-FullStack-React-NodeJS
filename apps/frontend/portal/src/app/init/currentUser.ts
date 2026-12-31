import type { AuthUser } from '@pawhaven/shared/types';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { apiClient } from '@/shared/utils/apiClient';

const UNAUTHORIZED_STATUS = 401;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const CURRENT_USER_STALE_MINUTES = 5;
const CURRENT_USER_STALE_TIME_MS =
  CURRENT_USER_STALE_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;

const isUnauthorized = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === UNAUTHORIZED_STATUS;

export const fetchCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    return await apiClient.get<AuthUser>('/auth/me');
  } catch (error) {
    // An anonymous session is a valid result, not a global auth failure.
    if (isUnauthorized(error)) {
      return null;
    }
    throw error;
  }
};

/**
 * The backend cookie determines the current identity. The query key therefore
 * represents the current session and never accepts a user id from the client.
 */
export const currentUserQueryOptions = () => ({
  queryKey: sharedQueryKeys.auth.currentUser(),
  queryFn: fetchCurrentUser,
  staleTime: CURRENT_USER_STALE_TIME_MS,
  retry: false,
});
