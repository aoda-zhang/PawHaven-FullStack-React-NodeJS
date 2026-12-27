import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from '../api/guidePdf.api';

export const openGuidePdf = async (template: GuideSlug): Promise<void> => {
  const previewWindow = window.open('about:blank', '_blank');

  if (!previewWindow) {
    throw new Error('The browser blocked opening the PDF tab.');
  }

  try {
    const pdf = await downloadGuidePdf(template);
    const pdfUrl = URL.createObjectURL(
      new Blob([pdf], { type: 'application/pdf' }),
    );

    previewWindow.location.href = pdfUrl;
  } catch (error) {
    previewWindow.close();
    throw error;
  }
};
