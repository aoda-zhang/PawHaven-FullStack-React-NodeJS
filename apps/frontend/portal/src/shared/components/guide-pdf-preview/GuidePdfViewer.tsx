import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Document, Page, pdfjs } from 'react-pdf';

import { GuidePdfPreviewToolbar } from './GuidePdfPreviewToolbar';

import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface GuidePdfViewerProps {
  file: Blob;
  onError: () => void;
}

export const GuidePdfViewer = ({ file, onError }: GuidePdfViewerProps) => {
  const { t } = useTranslation();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [pageWidth, setPageWidth] = useState(800);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setPageWidth(Math.min(900, Math.max(200, entry.contentRect.width - 32)));
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [container]);

  const handleDocumentLoad = ({ numPages }: { numPages: number }) => {
    setPageCount(numPages);
    setPageNumber(1);
  };

  return (
    <section
      aria-label={t('rescueGuide.preview_document')}
      className="flex min-h-0 flex-1 flex-col gap-3"
    >
      <GuidePdfPreviewToolbar
        pageNumber={pageNumber}
        pageCount={pageCount}
        scale={scale}
        onPageChange={setPageNumber}
        onScaleChange={setScale}
      />

      <div
        ref={setContainer}
        className="bg-muted/40 flex min-h-0 flex-1 items-start justify-center overflow-auto rounded-panel p-4"
      >
        <Document
          file={file}
          onLoadSuccess={handleDocumentLoad}
          onLoadError={onError}
          loading={
            <p className="text-text-secondary py-12 text-sm" role="status">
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
            onLoadError={onError}
            loading={
              <p className="text-text-secondary py-12 text-sm" role="status">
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
    </section>
  );
};
