import type { ApiErrorInfo } from '@pawhaven/frontend-core';
import { queryOptions } from '@tanstack/react-query';

import { getCurrentUser } from './auth.api';
import { authQueryKeys } from './auth.queryKeys';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const CURRENT_USER_STALE_MINUTES = 5;
const CURRENT_USER_STALE_TIME_MS =
  CURRENT_USER_STALE_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;
const MAX_SESSION_RETRIES = 2;
const REQUEST_TIMEOUT_STATUS = 408;
const RATE_LIMIT_STATUS = 429;
const SERVER_ERROR_MIN_STATUS = 500;
const SERVER_ERROR_MAX_STATUS = 599;

const isRetryableSessionError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null || !('type' in error)) {
    return false;
  }

  const apiError = error as ApiErrorInfo;
  const { status, type } = apiError;

  if (status === 401 || status === 403) return false;

  return (
    type === 'NETWORK' ||
    type === 'SERVER' ||
    type === 'MAINTENANCE' ||
    status === REQUEST_TIMEOUT_STATUS ||
    status === RATE_LIMIT_STATUS ||
    (typeof status === 'number' &&
      status >= SERVER_ERROR_MIN_STATUS &&
      status <= SERVER_ERROR_MAX_STATUS)
  );
};

export const currentUserQueryOptions = () =>
  queryOptions({
    queryKey: authQueryKeys.current(),
    queryFn: getCurrentUser,
    staleTime: CURRENT_USER_STALE_TIME_MS,
    retry: (failureCount, error) =>
      failureCount < MAX_SESSION_RETRIES && isRetryableSessionError(error),
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });
