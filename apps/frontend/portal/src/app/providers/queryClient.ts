import { getRequestQueryOptions } from '@pawhaven/frontend-core';
import { QueryClient } from '@tanstack/react-query';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { loadConfig } from '@/config';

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
        const { pathname, search } = window.location;
        const isAuthPage =
          pathname === routePaths.login || pathname === routePaths.register;

        // Invalid credentials on an auth page do not invalidate an existing
        // browser session. /auth/me handles anonymous 401 responses locally.
        if (isAuthPage) {
          return;
        }

        client?.setQueryData(['auth', 'current'], null);
        window.location.replace(
          `${routePaths.login}?${routeSearchParams.redirect}=${encodeURIComponent(`${pathname}${search}`)}`,
        );
      },
    }),
  );

  return client;
};
