import { getLocale } from '@pawhaven/frontend-core';
import type { GuideSlug } from '@pawhaven/shared/types';
import { Dialog, FileDownloadButton, showToast } from '@pawhaven/ui';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Document, Page, pdfjs } from 'react-pdf';

import { useGuidePdfPreview } from '../api/guidePdf.queries';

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
  const locale = getLocale();
  const {
    data: file,
    isPending,
    isError,
  } = useGuidePdfPreview(template, locale, open);
  const [failedFile, setFailedFile] = useState<Blob | null>(null);
  const [loadedDocument, setLoadedDocument] = useState<{
    file: Blob;
    numPages: number;
  } | null>(null);
  const [pageContainer, setPageContainer] = useState<HTMLDivElement | null>(
    null,
  );
  const [pageWidth, setPageWidth] = useState(0);

  const pageContainerRef = useCallback((element: HTMLDivElement | null) => {
    setPageContainer(element);
  }, []);

  useEffect(() => {
    if (!pageContainer) return undefined;

    const observer = new ResizeObserver((entries) => {
      const [entry] = entries;
      if (entry) setPageWidth(Math.floor(entry.contentRect.width));
    });

    observer.observe(pageContainer);
    return () => observer.disconnect();
  }, [pageContainer]);

  const hasRenderError = file !== undefined && failedFile === file;
  const numPages =
    loadedDocument !== null && loadedDocument.file === file
      ? loadedDocument.numPages
      : 0;

  const previewContent = (() => {
    if ((isError && !file) || hasRenderError) {
      return (
        <p className="text-error py-12 text-sm" role="alert">
          {t('rescueGuide.preview_failed')}
        </p>
      );
    }

    if (isPending) {
      return (
        <p className="text-text-secondary py-12 text-sm" role="status">
          {t('rescueGuide.preview_loading')}
        </p>
      );
    }

    if (!file) return null;

    return (
      <Document
        file={file}
        onLoadSuccess={({ numPages: totalPages }) =>
          setLoadedDocument({ file, numPages: totalPages })
        }
        onLoadError={() => setFailedFile(file)}
        loading={
          <p className="text-text-secondary py-12 text-sm" role="status">
            {t('rescueGuide.preview_rendering')}
          </p>
        }
      >
        <div className="rounded-panel bg-muted/40 flex w-full min-w-0 flex-col items-center gap-4 p-4">
          <div ref={pageContainerRef} className="w-full min-w-0">
            {pageWidth > 0 &&
              Array.from({ length: numPages }, (_, index) => (
                <Page
                  key={index + 1}
                  pageNumber={index + 1}
                  width={pageWidth}
                  className="max-w-full [&>canvas]:h-auto [&>canvas]:max-w-full"
                  renderAnnotationLayer
                  renderTextLayer
                  loading={
                    <p
                      className="text-text-secondary py-12 text-sm"
                      role="status"
                    >
                      {t('rescueGuide.preview_rendering')}
                    </p>
                  }
                  error={
                    <p
                      className="text-error py-12 text-sm"
                      role="alert"
                    >
                      {t('rescueGuide.preview_failed')}
                    </p>
                  }
                  onRenderError={() => setFailedFile(file)}
                />
              ))}
          </div>
        </div>
      </Document>
    );
  })();

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t('rescueGuide.preview_close')}
      contentClassName="!flex !dialog-preview-size !flex-col !overflow-hidden"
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
      {previewContent}
    </Dialog>
  );
};
