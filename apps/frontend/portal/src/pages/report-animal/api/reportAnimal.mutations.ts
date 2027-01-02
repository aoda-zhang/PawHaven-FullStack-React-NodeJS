import { useMutation } from '@tanstack/react-query';

import { createReportAnimal } from './reportAnimal.api';

export const useCreateReportAnimal = () =>
  useMutation({
    mutationKey: ['reportAnimal', 'create'],
    mutationFn: createReportAnimal,
    meta: { isShowClientError: true },
  });
