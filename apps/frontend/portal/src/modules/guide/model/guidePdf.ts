export const createGuidePdfPreviewWindow = (): Window | null =>
  window.open('about:blank', '_blank');

export const showGuidePdfPreview = (
  previewWindow: Window,
  pdf: Blob,
): void => {
  const pdfUrl = URL.createObjectURL(pdf);

  try {
    previewWindow.location.href = pdfUrl;
  } catch (error) {
    URL.revokeObjectURL(pdfUrl);
    throw error;
  }

  const cleanupInterval = window.setInterval(() => {
    if (previewWindow.closed) {
      window.clearInterval(cleanupInterval);
      URL.revokeObjectURL(pdfUrl);
    }
  }, 1000);
};
