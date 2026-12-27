import { Button, FileDownloadButton, Loading, showToast } from '@pawhaven/ui';
import { Download, Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { RescueGuideDownloadItem } from '../types';

import { useDownloadGuidePdf } from '@/shared/widgets/guide/guidePdf.mutations';
import { useGuidePdfPreview } from '@/shared/widgets/guide/useGuidePdfPreview';

interface GuideDownloadCardProps {
  item: RescueGuideDownloadItem;
}

export const GuideDownloadCard = ({ item }: GuideDownloadCardProps) => {
  const { t } = useTranslation();
  const GuideIcon = item.icon;
  const { isPending, viewGuide } = useGuidePdfPreview(item.slug);
  const downloadGuidePdf = useDownloadGuidePdf(item.slug);

  return (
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
        {isPending ? (
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <Loading className="flex items-center justify-center [&>div]:size-8" />
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={viewGuide}
            className="min-w-0 flex-1"
          >
            <span className="flex items-center justify-center gap-2">
              <Eye className="size-4" aria-hidden="true" />
              <span>{t('rescueGuide.view')}</span>
            </span>
          </Button>
        )}

        <div className="min-w-0 flex-1 [&>button]:w-full">
          <FileDownloadButton
            fileFetchRequest={() => downloadGuidePdf.mutateAsync()}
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
  );
};
