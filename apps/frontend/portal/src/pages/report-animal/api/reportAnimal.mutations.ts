import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createReportAnimal } from './reportAnimal.api';

import { invalidateReportAnimalCreatedQueries } from '@/app/query-invalidation/queryInvalidationPolicies';

export const useCreateReportAnimal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reportAnimal', 'create'],
    mutationFn: createReportAnimal,
    meta: { isShowClientError: true },
    onSuccess: () => invalidateReportAnimalCreatedQueries(queryClient),
  });
};
