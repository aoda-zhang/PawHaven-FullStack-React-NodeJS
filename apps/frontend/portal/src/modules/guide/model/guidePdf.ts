export const showGuidePdfPreview = (pdf: Blob): boolean => {
  const pdfUrl = URL.createObjectURL(pdf);
  const previewWindow = window.open(pdfUrl, '_blank');

  if (!previewWindow) {
    URL.revokeObjectURL(pdfUrl);
    return false;
  }

  previewWindow.opener = null;
  previewWindow.addEventListener(
    'pagehide',
    () => URL.revokeObjectURL(pdfUrl),
    { once: true },
  );

  return true;
};
