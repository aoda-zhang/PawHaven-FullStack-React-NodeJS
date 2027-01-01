import type { QueryClient } from '@tanstack/react-query';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';
import { rescueDetailQueryKeys } from '@/pages/rescue-detail/api/rescueDetail.queryKeys';
import { authQueryKeys } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

/**
 * Application-level cache effects for workflows that span independent Pages.
 * Each Page remains the owner of its Query Keys.
 */
export const invalidateReportAnimalCreatedQueries = (
  queryClient: QueryClient,
) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: homeQueryKeys.all(),
    }),
    queryClient.invalidateQueries({
      queryKey: rescueCasesQueryKeys.all(),
    }),
  ]);

/**
 * Removes page data that must not survive an authenticated session change.
 */
export const removeSessionDependentPageQueries = (queryClient: QueryClient) => {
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
 * Clears all session-scoped application data after the authenticated user changes.
 */
export const removeSessionDependentQueries = (queryClient: QueryClient) => {
  queryClient.removeQueries({
    queryKey: bootstrapQueryKeys.all(),
  });
  removeSessionDependentPageQueries(queryClient);
};

/**
 * Resets the current-user state after an authenticated API request is rejected.
 */
export const resetSessionAfterUnauthorized = (queryClient: QueryClient) =>
  queryClient
    .cancelQueries(
      {
        queryKey: authQueryKeys.currentUser,
        exact: true,
      },
      { revert: false },
    )
    .then(() => {
      queryClient.setQueryData(authQueryKeys.currentUser, null);
      removeSessionDependentQueries(queryClient);
    });
