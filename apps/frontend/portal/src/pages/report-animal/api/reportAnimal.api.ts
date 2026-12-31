import {
  CreateReportAnimalResultSchema,
  type AnimalReportDto,
  type CreateReportAnimalResult,
} from '@pawhaven/shared/types';

import { apiClient } from '@/shared/utils/apiClient';

export const createReportAnimal = async (
  data: AnimalReportDto,
): Promise<CreateReportAnimalResult> => {
  const response = await apiClient.post<unknown>(
    '/core/report-animal',
    data,
  );

  return CreateReportAnimalResultSchema.parse(response);
};
