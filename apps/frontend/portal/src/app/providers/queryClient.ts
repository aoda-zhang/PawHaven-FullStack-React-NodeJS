import { HTTP_STATUS } from '@pawhaven/shared';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { loadConfig } from '@/config';
import { authQueryKeys } from '@/features/auth/auth.queryKeys';
import { bootstrapQueryKeys } from '@/features/bootstrap/bootstrap.queryKeys';
import { getSharedQueryClient } from '@/shared/lib/query-client/queryClient';

const FIVE_MINUTES_MS = 300_000;
const THIRTY_MINUTES_MS = 1_800_000;

/**
 * App composition: inject Portal-specific behavior into shared QueryClient
 * infrastructure. Shared code does not know about routes or feature query keys.
 */
export const getQueryClient = () => {
  const queryConfig = loadConfig().query;

  return getSharedQueryClient({
    refetchOnReconnect: queryConfig?.refetchOnReconnect ?? true,
    refetchOnWindowFocus: queryConfig?.refetchOnWindowFocus ?? false,
    staleTime: queryConfig?.staleTime ?? FIVE_MINUTES_MS,
    gcTime: queryConfig?.gcTime ?? THIRTY_MINUTES_MS,
    onAuthError: (errorInfo) => {
      if (errorInfo.status !== HTTP_STATUS.UNAUTHORIZED) {
        return;
      }

      const { pathname, search } = window.location;
      const isAuthPage =
        pathname === routePaths.login || pathname === routePaths.register;

      if (isAuthPage) {
        return;
      }

      // Do not expose stale identity or bootstrap data after an unauthorized response.
      const queryClient = getSharedQueryClient();
      queryClient.setQueryData(authQueryKeys.current(), null);
      queryClient.removeQueries({ queryKey: bootstrapQueryKeys.all() });
      window.location.replace(
        `${routePaths.login}?${routeSearchParams.redirect}=${encodeURIComponent(`${pathname}${search}`)}`,
      );
    },
  });
};
