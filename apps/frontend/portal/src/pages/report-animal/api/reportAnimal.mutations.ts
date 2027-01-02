import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createReportAnimal } from './reportAnimal.api';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';

export const useCreateReportAnimal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reportAnimal', 'create'],
    mutationFn: createReportAnimal,
    meta: { isShowClientError: true },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: rescueCasesQueryKeys.all(),
      });
      queryClient.invalidateQueries({ queryKey: homeQueryKeys.all() });
    },
  });
};
