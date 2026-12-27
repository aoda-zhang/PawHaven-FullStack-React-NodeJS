import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from '../api/guidePdf.api';

export const openGuidePdf = async (template: GuideSlug): Promise<void> => {
  const previewWindow = window.open('about:blank', '_blank');

  if (!previewWindow) {
    throw new Error('The browser blocked opening the PDF tab.');
  }

  let pdfUrl: string | undefined;
  let cleanupInterval: number | undefined;

  try {
    const pdf = await downloadGuidePdf(template);
    pdfUrl = URL.createObjectURL(
      new Blob([pdf], { type: 'application/pdf' }),
    );

    previewWindow.location.href = pdfUrl;

    cleanupInterval = window.setInterval(() => {
      if (previewWindow.closed) {
        if (cleanupInterval !== undefined) {
          window.clearInterval(cleanupInterval);
        }

        if (pdfUrl) {
          URL.revokeObjectURL(pdfUrl);
        }
      }
    }, 1000);
  } catch (error) {
    if (cleanupInterval !== undefined) {
      window.clearInterval(cleanupInterval);
    }

    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }

    previewWindow.close();
    throw error;
  }
};
