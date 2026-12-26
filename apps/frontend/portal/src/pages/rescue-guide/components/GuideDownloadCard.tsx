import { Button, FileDownloadButton, showToast } from '@pawhaven/ui';
import { Download, Eye } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { RescueGuideDownloadItem } from '../types';

import { downloadGuidePdf } from '@/modules/guide/api/guidePdf.api';

const GuidePdfPreviewDialog = lazy(() =>
  import('@/modules/guide').then(({ GuidePdfPreviewDialog: Component }) => ({
    default: Component,
  })),
);

interface GuideDownloadCardProps {
  item: RescueGuideDownloadItem;
}

export const GuideDownloadCard = ({ item }: GuideDownloadCardProps) => {
  const { t } = useTranslation();
  const [previewOpen, setPreviewOpen] = useState(false);

  const GuideIcon = item.icon;

  return (
    <>
      <article className="bg-card border-border shadow-card hover:shadow-modal rounded-card-large flex h-full flex-col gap-4 border p-5 transition-shadow">
        <div className="flex flex-1 items-start gap-3">
          <span className="text-accent-foreground rounded-icon flex size-11 shrink-0 items-center justify-center">
            <GuideIcon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-text text-lg font-semibold">
              {t(item.titleKey)}
            </h3>
            <p className="text-text-secondary mt-1 text-sm leading-relaxed">
              {t(item.descriptionKey)}
            </p>
          </div>
        </div>

        <div className="mt-auto flex w-full gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewOpen(true)}
            className="min-w-0 flex-1"
          >
            <span className="flex items-center justify-center gap-2">
              <Eye className="size-4" aria-hidden="true" />
              <span>{t('rescueGuide.view')}</span>
            </span>
          </Button>

          <div className="min-w-0 flex-1 [&>button]:w-full">
            <FileDownloadButton
              fileFetchRequest={() => downloadGuidePdf(item.slug)}
              fileName={item.fileName}
              onError={() => {
                showToast({
                  type: 'error',
                  message: t('rescueGuide.download_failed'),
                });
              }}
            >
              <span className="flex items-center justify-center gap-2">
                <Download className="size-4" aria-hidden="true" />
                <span>{t('rescueGuide.download')}</span>
              </span>
            </FileDownloadButton>
          </div>
        </div>
      </article>

      {previewOpen && (
        <Suspense fallback={null}>
          <GuidePdfPreviewDialog
            open
            onOpenChange={setPreviewOpen}
            template={item.slug}
            title={t(item.titleKey)}
            fileName={item.fileName}
          />
        </Suspense>
      )}
    </>
  );
};
