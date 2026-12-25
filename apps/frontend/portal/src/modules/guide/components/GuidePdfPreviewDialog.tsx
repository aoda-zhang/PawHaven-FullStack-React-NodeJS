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

type PreviewStatus = 'idle' | 'loading' | 'ready' | 'error';

export const GuidePdfPreviewDialog = ({
  open,
  onOpenChange,
  template,
  title,
  fileName,
}: GuidePdfPreviewDialogProps) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<Blob | null>(null);
  const [status, setStatus] = useState<PreviewStatus>('idle');
  const [numPages, setNumPages] = useState(0);

  useEffect(() => {
    if (!open) {
      setFile(null);
      setNumPages(0);
      setStatus('idle');
      return;
    }

    let cancelled = false;

    setFile(null);
    setNumPages(0);
    setStatus('loading');

    void downloadGuidePdf(template)
      .then((pdf) => {
        if (!cancelled) {
          setFile(pdf);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [open, template]);

  const handleLoadError = () => {
    setStatus('error');
    setFile(null);
    setNumPages(0);
  };

  const handleLoadSuccess = ({ numPages: totalPages }: { numPages: number }) => {
    setNumPages(totalPages);
  };

  const handleDownloadError = () => {
    showToast({
      type: 'error',
      message: t('rescueGuide.download_failed'),
    });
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
        file ? (
          <FileDownloadButton
            fileFetchRequest={() => Promise.resolve(file)}
            fileName={fileName}
            onError={handleDownloadError}
          >
            {t('rescueGuide.download')}
          </FileDownloadButton>
        ) : undefined
      }
    >
      {status === 'loading' && (
        <p className="text-text-secondary py-12 text-sm" role="status">
          {t('rescueGuide.preview_loading')}
        </p>
      )}

      {status === 'error' && (
        <p className="text-text-secondary py-12 text-sm" role="alert">
          {t('rescueGuide.preview_failed')}
        </p>
      )}

      {status === 'ready' && file && (
        <div className="bg-muted/40 flex flex-col items-center gap-4 rounded-panel p-4">
          <Document
            className="flex w-full flex-col items-center gap-4"
            file={file}
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleLoadError}
            loading={
              <p className="text-text-secondary py-12 text-sm" role="status">
                {t('rescueGuide.preview_rendering')}
              </p>
            }
            error={
              <p className="text-destructive py-12 text-sm" role="alert">
                {t('rescueGuide.preview_failed')}
              </p>
            }
          >
            {Array.from({ length: numPages }, (_, index) => (
              <Page
                key={index + 1}
                pageNumber={index + 1}
                width={720}
                className="max-w-full [&>canvas]:h-auto [&>canvas]:max-w-full"
                renderAnnotationLayer
                renderTextLayer
                loading={
                  <p className="text-text-secondary py-12 text-sm" role="status">
                    {t('rescueGuide.preview_rendering')}
                  </p>
                }
                error={
                  <p className="text-destructive py-12 text-sm" role="alert">
                    {t('rescueGuide.preview_failed')}
                  </p>
                }
              />
            ))}
          </Document>
        </div>
      )}
    </Dialog>
  );
};
