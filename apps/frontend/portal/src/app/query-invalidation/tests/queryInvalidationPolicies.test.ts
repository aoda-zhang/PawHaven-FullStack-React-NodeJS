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

const createDeferred = <T>() => {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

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

  it('removes user-scoped page queries', () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'Home' });
    queryClient.setQueryData(rescueCasesQueryKeys.list(), []);
    queryClient.setQueryData(rescueDetailQueryKeys.followStatus('PAW-0001'), {
      isFollowing: true,
    });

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
    queryClient.setQueryData(rescueDetailQueryKeys.followStatus('PAW-0001'), {
      isFollowing: true,
    });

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
    queryClient.setQueryData(rescueDetailQueryKeys.followStatus('PAW-0001'), {
      isFollowing: true,
    });

    await resetSessionAfterUnauthorized(queryClient);

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
    expect(
      queryClient.getQueryCache().find({
        queryKey: bootstrapQueryKeys.all(),
        exact: false,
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

  it('does not allow a pending current-user request to restore a user after a 401', async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.currentUser, {
      userId: 'user-1',
    });
    const pendingCurrentUser = createDeferred<{ userId: string }>();
    const currentUserRequest = queryClient.fetchQuery({
      queryKey: authQueryKeys.currentUser,
      queryFn: () => pendingCurrentUser.promise,
      staleTime: 0,
    });
    const settledCurrentUserRequest = currentUserRequest.catch(() => undefined);

    await resetSessionAfterUnauthorized(queryClient);
    pendingCurrentUser.resolve({ userId: 'stale-user' });
    await settledCurrentUserRequest;

    expect(queryClient.getQueryData(authQueryKeys.currentUser)).toBeNull();
  });
});
