import type { GuideSlug } from '@pawhaven/shared/types';

import { apiClient } from '@/shared/utils/apiClient';

export const downloadGuidePdf = (template: GuideSlug): Promise<Blob> =>
  apiClient.postBlob<{ template: GuideSlug }>('/core/guide/pdf', { template });
