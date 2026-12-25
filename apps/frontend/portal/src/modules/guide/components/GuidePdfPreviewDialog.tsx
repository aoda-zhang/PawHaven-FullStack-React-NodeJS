import { Dialog, FileDownloadButton, showToast } from '@pawhaven/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Document, Page, pdfjs } from 'react-pdf';

import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from '../api/guidePdf.api';

import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface GuidePdfPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: GuideSlug;
  title: string;
  fileName: string;
}

export const GuidePdfPreviewDialog = ({
  open,
  onOpenChange,
  template,
  title,
  fileName,
}: GuidePdfPreviewDialogProps) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [numPages, setNumPages] = useState(0);

  useEffect(() => {
    if (!open) {
      setFile(null);
      setError(false);
      setNumPages(0);
      return;
    }

    let cancelled = false;

    setFile(null);
    setError(false);
    setNumPages(0);

    void downloadGuidePdf(template)
      .then((pdf) => {
        if (!cancelled) setFile(pdf);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, template]);

  const handleError = () => {
    setError(true);
    setFile(null);
    setNumPages(0);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t('rescueGuide.preview_close')}
      contentClassName="!flex !h-[min(90vh,var(--size-dialog-preview-max-height))] !max-w-[min(96vw,var(--size-dialog-preview-max-width))] !flex-col !overflow-hidden"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden space-y-0"
      childrenClassName="min-h-0 flex-1 overflow-y-auto"
      footer={
        file && (
          <FileDownloadButton
            fileFetchRequest={() => Promise.resolve(file)}
            fileName={fileName}
            onError={() =>
              showToast({
                type: 'error',
                message: t('rescueGuide.download_failed'),
              })
            }
          >
            {t('rescueGuide.download')}
          </FileDownloadButton>
        )
      }
    >
      {error ? (
        <p className="text-destructive py-12 text-sm" role="alert">
          {t('rescueGuide.preview_failed')}
        </p>
      ) : !file ? (
        <p className="text-text-secondary py-12 text-sm" role="status">
          {t('rescueGuide.preview_loading')}
        </p>
      ) : (
        <Document
          file={file}
          onLoadSuccess={({ numPages: totalPages }) => setNumPages(totalPages)}
          onLoadError={handleError}
          loading={
            <p className="text-text-secondary py-12 text-sm" role="status">
              {t('rescueGuide.preview_rendering')}
            </p>
          }
        >
          <div className="bg-muted/40 flex flex-col items-center gap-4 rounded-panel p-4">
            {Array.from({ length: numPages }, (_, index) => (
              <Page
                key={index + 1}
                pageNumber={index + 1}
                width={720}
                className="max-w-full [&>canvas]:h-auto [&>canvas]:max-w-full"
                renderAnnotationLayer
                renderTextLayer
                onRenderError={handleError}
              />
            ))}
          </div>
        </Document>
      )}
    </Dialog>
  );
};
