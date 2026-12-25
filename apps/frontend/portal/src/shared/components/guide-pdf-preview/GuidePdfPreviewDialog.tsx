import { FileDownloadButton, Dialog, showToast } from '@pawhaven/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from '@/shared/api/guidePdf.api';

import { GuidePdfViewer } from './GuidePdfViewer';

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

  useEffect(() => {
    if (!open) {
      setFile(null);
      setStatus('idle');
      return;
    }

    let cancelled = false;

    setFile(null);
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

  const handlePreviewError = () => {
    setStatus('error');
    setFile(null);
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
      childrenClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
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
        <GuidePdfViewer file={file} onError={handlePreviewError} />
      )}
    </Dialog>
  );
};
