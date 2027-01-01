import { getRequestQueryOptions } from '@pawhaven/frontend-core';
import { QueryClient } from '@tanstack/react-query';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { loadConfig } from '@/config';
import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

const FIVE_MINUTES_MS = 300_000;
const THIRTY_MINUTES_MS = 1_800_000;

let client: QueryClient | null = null;

export const getQueryClient = (): QueryClient => {
  if (client) {
    return client;
  }

  const queryConfig = loadConfig().query;

  client = new QueryClient(
    getRequestQueryOptions({
      refetchOnReconnect: queryConfig?.refetchOnReconnect ?? true,
      refetchOnWindowFocus: queryConfig?.refetchOnWindowFocus ?? false,
      staleTime: queryConfig?.staleTime ?? FIVE_MINUTES_MS,
      gcTime: queryConfig?.gcTime ?? THIRTY_MINUTES_MS,
      onAuthError: () => {
        client?.removeQueries({ queryKey: bootstrapQueryKeys.all() });
        client?.removeQueries({ queryKey: sharedQueryKeys.home.all() });
        client?.removeQueries({ queryKey: sharedQueryKeys.rescueCases.all() });
        const { pathname, search } = window.location;
        const isAuthPage =
          pathname === routePaths.login || pathname === routePaths.register;
        if (!isAuthPage) {
          window.location.replace(
            `${routePaths.login}?${routeSearchParams.redirect}=${encodeURIComponent(`${pathname}${search}`)}`,
          );
        }
      },
    }),
  );

  return client;
};
