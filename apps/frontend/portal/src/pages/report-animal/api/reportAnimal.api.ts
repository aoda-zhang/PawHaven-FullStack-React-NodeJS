import {
  CreateReportAnimalResultSchema,
  type AnimalReportDto,
  type CreateReportAnimalResult,
} from '@pawhaven/shared/types';

import { apiClient } from '@/shared/lib/api-client/apiClient';

export const createReportAnimal = async (
  data: AnimalReportDto,
): Promise<CreateReportAnimalResult> => {
  const result = await apiClient.post<unknown>('/core/report-animal', data);
  return CreateReportAnimalResultSchema.parse(result);
};
