import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';

import {
  invalidateReportAnimalCreatedQueries,
  removeSessionDependentPageQueries,
  removeSessionDependentQueries,
  resetSessionAfterUnauthorized,
} from '../queryInvalidationPolicies';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';
import { rescueDetailQueryKeys } from '@/pages/rescue-detail/api/rescueDetail.queryKeys';
import { authQueryKeys } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

describe('query invalidation policies', () => {
  let queryClient: QueryClient | undefined;

  afterEach(() => {
    queryClient?.clear();
  });

  it('invalidates Home and Rescue Cases after an animal report is created', async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    queryClient.setQueryData(rescueCasesQueryKeys.list(), []);

    await invalidateReportAnimalCreatedQueries(queryClient);

    expect(
      queryClient.getQueryState(homeQueryKeys.content())?.isInvalidated,
    ).toBe(true);
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list())?.isInvalidated,
    ).toBe(true);
  });

  it('removes user-scoped Home and Rescue Cases queries', () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    queryClient.setQueryData(rescueCasesQueryKeys.list(), []);
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus('PAW-0001'),
      { isFollowing: true },
    );

    removeSessionDependentPageQueries(queryClient);

    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list()),
    ).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueDetailQueryKeys.followStatus('PAW-0001')),
    ).toBeUndefined();
  });

  it('removes Bootstrap and page queries when the authenticated session changes', () => {
    queryClient = new QueryClient();
    const bootstrapKey = bootstrapQueryKeys.data({
      userId: 'user-1',
      menuUpdateAt: '',
    });
    queryClient.setQueryData(bootstrapKey, { menus: [] });
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    queryClient.setQueryData(rescueCasesQueryKeys.list(), []);
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus('PAW-0001'),
      { isFollowing: true },
    );

    removeSessionDependentQueries(queryClient);

    expect(queryClient.getQueryState(bootstrapKey)).toBeUndefined();
    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list()),
    ).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueDetailQueryKeys.followStatus('PAW-0001')),
    ).toBeUndefined();
  });

  it('resets the current user and session-dependent data after an unauthorized response', async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.currentUser, {
      userId: 'user-1',
    });
    queryClient.setQueryData(
      bootstrapQueryKeys.data({ userId: 'user-1', menuUpdateAt: '' }),
      { menus: [] },
    );
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    queryClient.setQueryData(rescueCasesQueryKeys.list(), []);
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus('PAW-0001'),
      { isFollowing: true },
    );

    await resetSessionAfterUnauthorized(queryClient);

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
    expect(
      queryClient.getQueryCache().find({
        queryKey: bootstrapQueryKeys.all(),
      }),
    ).toBeUndefined();
    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list()),
    ).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueDetailQueryKeys.followStatus('PAW-0001')),
    ).toBeUndefined();
  });
});
