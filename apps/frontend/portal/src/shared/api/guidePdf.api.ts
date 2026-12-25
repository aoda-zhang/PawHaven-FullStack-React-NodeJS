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

/**
 * Opens a tab synchronously before awaiting the PDF request, avoiding popup
 * blockers while rendering the returned PDF in the browser's native viewer.
 */
export const previewPdf = async (template: string): Promise<void> => {
  const previewTab = window.open('about:blank', '_blank');

  if (!previewTab) {
    throw new Error('The PDF preview tab was blocked by the browser.');
  }

  previewTab.opener = null;

  try {
    const pdf = await downloadPdf(template);
    const pdfUrl = URL.createObjectURL(pdf);
    previewTab.location.replace(pdfUrl);
  } catch (error) {
    previewTab.close();
    throw error;
  }
};
