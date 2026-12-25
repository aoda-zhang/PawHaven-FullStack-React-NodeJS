import { apiClient } from '@/shared/utils/apiClient';

interface PdfRenderRequest {
  template: string;
}

/**
 * Generates a rescue-guide PDF through core-service.
 * Locale is supplied by the API client's X-locale header.
 */
export const downloadPdf = (template: string): Promise<Blob> =>
  apiClient.postBlob<PdfRenderRequest>('/core/guide/pdf', { template });
