import { Button, FileDownloadButton, showToast } from '@pawhaven/ui';
import { Download, Eye, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { RescueGuideDownloadItem } from '../types';

interface GuideDownloadCardProps {
  item: RescueGuideDownloadItem;
  onView: () => Promise<void>;
  fileFetchRequest: () => Promise<Blob>;
}

export const GuideDownloadCard = ({
  item,
  onView,
  fileFetchRequest,
}: GuideDownloadCardProps) => {
  const { t } = useTranslation();
  const [isViewing, setIsViewing] = useState(false);
  const GuideIcon = item.icon;

  const handleView = async () => {
    setIsViewing(true);

    try {
      await onView();
    } finally {
      setIsViewing(false);
    }
  };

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
        <Button
          type="button"
          variant="outline"
          onClick={handleView}
          disabled={isViewing}
          className="min-w-0 flex-1"
        >
          <span className="flex items-center justify-center gap-2">
            {isViewing ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
            <span>{t('rescueGuide.view')}</span>
          </span>
        </Button>

        <div className="min-w-0 flex-1 [&>button]:w-full">
          <FileDownloadButton
            fileFetchRequest={fileFetchRequest}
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
