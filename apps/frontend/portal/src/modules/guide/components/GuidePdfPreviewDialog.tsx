import { Button, Dialog, FileDownloadButton, showToast } from '@pawhaven/ui';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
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
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1);
  const [pageWidth, setPageWidth] = useState(800);

  useEffect(() => {
    if (!open) {
      setPdf(null);
      setNumPages(0);
      setPageNumber(1);
      setScale(1);
      setError(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(false);
    setPdf(null);
    setNumPages(0);
    setPageNumber(1);

    downloadGuidePdf(template)
      .then((blob) => {
        if (active) setPdf(blob);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        showToast({
          type: 'error',
          message: t('rescueGuide.preview_failed'),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, template, t]);

  useEffect(() => {
    if (!open || !container) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setPageWidth(Math.min(900, Math.max(200, entry.contentRect.width - 32)));
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [container, open]);

  const handleLoadError = () => {
    setError(true);
    showToast({
      type: 'error',
      message: t('rescueGuide.preview_failed'),
    });
  };

  const handleLoadSuccess = ({ numPages: totalPages }: { numPages: number }) => {
    setNumPages(totalPages);
    setPageNumber(1);
  };

  const changeScale = (amount: number) => {
    setScale((current) => Math.min(2, Math.max(0.6, current + amount)));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t('rescueGuide.preview_close')}
      contentClassName="!max-w-[min(96vw,var(--size-dialog-preview-max-width))] !h-[min(90vh,var(--size-dialog-preview-max-height))] !overflow-hidden"
      footer={
        pdf ? (
          <FileDownloadButton
            fileFetchRequest={() => Promise.resolve(pdf)}
            fileName={fileName}
            onError={() => {
              showToast({
                type: 'error',
                message: t('rescueGuide.download_failed'),
              });
            }}
          >
            {t('rescueGuide.download')}
          </FileDownloadButton>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!pdf || pageNumber <= 1}
              onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {t('rescueGuide.preview_previous')}
            </Button>
            <span className="text-text-secondary min-w-20 text-center text-sm tabular-nums">
              {numPages > 0 ? `${pageNumber} / ${numPages}` : '—'}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={!pdf || pageNumber >= numPages}
              onClick={() =>
                setPageNumber((current) => Math.min(numPages, current + 1))
              }
            >
              {t('rescueGuide.preview_next')}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!pdf || scale <= 0.6}
              aria-label={t('rescueGuide.preview_zoom_out')}
              onClick={() => changeScale(-0.2)}
            >
              <Minus className="size-4" aria-hidden="true" />
            </Button>
            <span className="text-text-secondary min-w-12 text-center text-sm tabular-nums">
              {Math.round(scale * 100)}%
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={!pdf || scale >= 2}
              aria-label={t('rescueGuide.preview_zoom_in')}
              onClick={() => changeScale(0.2)}
            >
              <Plus className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div
          ref={setContainer}
          className="bg-muted/40 flex h-[calc(90vh_-_var(--size-dialog-preview-content-offset))] min-h-64 items-start justify-start overflow-auto rounded-panel p-4"
        >
          {loading && (
            <p className="text-text-secondary py-12 text-sm">
              {t('rescueGuide.preview_loading')}
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive py-12 text-sm">
              {t('rescueGuide.preview_failed')}
            </p>
          )}
          {pdf && !error && (
            <div className="mx-auto">
              <Document
                file={pdf}
                onLoadSuccess={handleLoadSuccess}
                onLoadError={handleLoadError}
                loading={
                  <p className="text-text-secondary py-12 text-sm">
                    {t('rescueGuide.preview_rendering')}
                  </p>
                }
                error={
                  <p role="alert" className="text-destructive py-12 text-sm">
                    {t('rescueGuide.preview_failed')}
                  </p>
                }
              >
                <Page
                  pageNumber={pageNumber}
                  width={pageWidth}
                  scale={scale}
                  renderAnnotationLayer
                  renderTextLayer
                  loading={
                    <p className="text-text-secondary py-12 text-sm">
                      {t('rescueGuide.preview_rendering')}
                    </p>
                  }
                  error={
                    <p role="alert" className="text-destructive py-12 text-sm">
                      {t('rescueGuide.preview_failed')}
                    </p>
                  }
                />
              </Document>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};
