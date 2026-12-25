/**
 * Backwards-compatible feature entry point. The PDF API is shared by the
 * rescue-guide and rescue-detail pages, so its implementation lives in src/shared.
 */
export { downloadPdf, previewPdf } from '@/shared/api/guidePdf.api';
