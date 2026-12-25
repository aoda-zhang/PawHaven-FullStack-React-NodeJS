import { apiClient } from '@/shared/utils/apiClient';

interface PdfRenderRequest {
  template: string;
}

/**
 * The locale is no longer sent in the body: core-service resolves it from the
 * `X-locale` header that the API client already attaches, and forwards it to
 * document-service from there.
 */
export const downloadPdf = (template: string): Promise<Blob> =>
  apiClient.postBlob<PdfRenderRequest>('/core/guide/pdf', { template });

/**
 * Opens a tab synchronously (so browsers do not block the popup), then renders
 * the generated PDF in that tab once the API request has completed.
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
