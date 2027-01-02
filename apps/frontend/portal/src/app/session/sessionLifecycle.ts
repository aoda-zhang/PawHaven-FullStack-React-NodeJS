import type { QueryClient } from '@tanstack/react-query';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';
import { rescueDetailQueryKeys } from '@/pages/rescue-detail/api/rescueDetail.queryKeys';
import { authQueryKeys } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/features/bootstrap/bootstrap.queryKeys';

/**
 * Removes page queries that must not survive an authenticated session change.
 */
const removeSessionDependentPageQueries = (queryClient: QueryClient) => {
  queryClient.removeQueries({
    queryKey: homeQueryKeys.all(),
  });
  queryClient.removeQueries({
    queryKey: rescueCasesQueryKeys.all(),
  });
  queryClient.removeQueries({
    queryKey: rescueDetailQueryKeys.followStatusRoot(),
  });
};

/**
 * Clears session-scoped data owned by application features.
 *
 * Feature query keys remain owned by their respective features; this app-level
 * workflow coordinates their cleanup when the authenticated session changes.
 */
export const clearSessionScopedQueries = (queryClient: QueryClient) => {
  queryClient.removeQueries({
    queryKey: bootstrapQueryKeys.all(),
  });
  removeSessionDependentPageQueries(queryClient);
};

/**
 * Resets the current-user state and clears session-scoped data after a 401.
 */
export const handleUnauthorizedSession = async (
  queryClient: QueryClient,
): Promise<void> => {
  await queryClient.cancelQueries(
    {
      queryKey: authQueryKeys.currentUser,
      exact: true,
    },
    { revert: false },
  );

  queryClient.setQueryData(authQueryKeys.currentUser, null);
  clearSessionScopedQueries(queryClient);
};
