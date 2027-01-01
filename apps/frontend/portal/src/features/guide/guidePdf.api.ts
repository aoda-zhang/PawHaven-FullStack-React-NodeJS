import type { GuideSlug } from '@pawhaven/shared/types';

import { apiClient } from '@/shared/lib/api-client/apiClient';

/**
 * Generates a guide PDF through core-service.
 * Locale is supplied by the API client's X-locale header.
 */
export const downloadGuidePdf = (template: GuideSlug): Promise<Blob> =>
  apiClient.postBlob<{ template: GuideSlug }>('/core/guide/pdf', { template });
