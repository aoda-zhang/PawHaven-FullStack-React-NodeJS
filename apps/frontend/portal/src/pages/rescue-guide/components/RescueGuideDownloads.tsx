import { showToast } from '@pawhaven/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  rescueGuideCatalog,
  rescueGuidePresentations,
  rescueGuideDefaultIcon,
} from '../constants';
import type { RescueGuideDownloadItem } from '../types';

import { GuideDownloadCard } from './GuideDownloadCard';

import { showGuidePdfPreview, useDownloadGuidePdf } from '@/modules/guide';

export const RescueGuideDownloads = () => {
  const { t } = useTranslation();
  const downloadGuidePdf = useDownloadGuidePdf();
  const [viewingSlugs, setViewingSlugs] = useState<
    RescueGuideDownloadItem['slug'][]
  >([]);

  const handleView = async (slug: RescueGuideDownloadItem['slug']) => {
    setViewingSlugs((current) => [...current, slug]);

    try {
      const pdf = await downloadGuidePdf.mutateAsync(slug);

      if (!showGuidePdfPreview(pdf)) {
        showToast({
          type: 'error',
          message: t('rescueGuide.download_failed'),
        });
      }
    } catch {
      showToast({
        type: 'error',
        message: t('rescueGuide.download_failed'),
      });
    } finally {
      setViewingSlugs((current) =>
        current.filter((currentSlug) => currentSlug !== slug),
      );
    }
  };

  const items: RescueGuideDownloadItem[] = rescueGuideCatalog.map((doc) => {
    const presentation = rescueGuidePresentations[doc.slug];
    return {
      slug: doc.slug,
      fileName: doc.fileName,
      icon: presentation?.icon ?? rescueGuideDefaultIcon,
      titleKey: doc.titleKey,
      descriptionKey: doc.descriptionKey,
    };
  });

  return (
    <div className="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((item) => (
        <GuideDownloadCard
          key={item.slug}
          item={item}
          isViewing={viewingSlugs.includes(item.slug)}
          onView={() => void handleView(item.slug)}
          fileFetchRequest={() => downloadGuidePdf.mutateAsync(item.slug)}
        />
      ))}
    </div>
  );
};
