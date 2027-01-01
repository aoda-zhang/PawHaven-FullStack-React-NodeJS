import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';

import {
  invalidateReportAnimalCreatedQueries,
  removeSessionDependentPageQueries,
  removeSessionDependentQueries,
} from '../queryInvalidationPolicies';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';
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

    removeSessionDependentPageQueries(queryClient);

    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list()),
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

    removeSessionDependentQueries(queryClient);

    expect(queryClient.getQueryState(bootstrapKey)).toBeUndefined();
    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      queryClient.getQueryState(rescueCasesQueryKeys.list()),
    ).toBeUndefined();
  });
});
