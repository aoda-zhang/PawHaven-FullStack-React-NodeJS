import type { AnimalReportDto } from '@pawhaven/shared/types';

import { apiClient } from '@/shared/lib/api-client/apiClient';

export interface CreateReportAnimalResult {
  id: string;
}

export const createReportAnimal = async (
  data: AnimalReportDto,
): Promise<CreateReportAnimalResult> => {
  return apiClient.post<CreateReportAnimalResult>('/core/report-animal', data);
};
