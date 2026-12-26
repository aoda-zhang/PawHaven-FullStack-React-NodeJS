import type { GuideSlug } from '@pawhaven/shared/types';

import { apiClient } from '@/shared/utils/apiClient';

/**
 * Generates a guide PDF through core-service.
 * Locale is supplied by the API client's X-locale header.
 */
export const downloadGuidePdf = (
  template: GuideSlug,
  signal?: AbortSignal,
): Promise<Blob> =>
  signal
    ? apiClient.postBlob<{ template: GuideSlug }>(
        '/core/guide/pdf',
        { template },
        { signal },
      )
    : apiClient.postBlob<{ template: GuideSlug }>(
        '/core/guide/pdf',
        { template },
      );
