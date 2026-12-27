import { showToast } from '@pawhaven/ui';
import { useTranslation } from 'react-i18next';

import {
  rescueGuideCatalog,
  rescueGuidePresentations,
  rescueGuideDefaultIcon,
} from '../constants';
import type { RescueGuideDownloadItem } from '../types';

import { GuideDownloadCard } from './GuideDownloadCard';

import {
  createGuidePdfPreviewWindow,
  showGuidePdfPreview,
  useDownloadGuidePdf,
} from '@/modules/guide';

export const RescueGuideDownloads = () => {
  const { t } = useTranslation();
  const downloadGuidePdf = useDownloadGuidePdf();

  const handleView = async (slug: RescueGuideDownloadItem['slug']) => {
    const previewWindow = createGuidePdfPreviewWindow();

    if (!previewWindow) {
      showToast({
        type: 'error',
        message: t('rescueGuide.download_failed'),
      });
      return;
    }

    try {
      const pdf = await downloadGuidePdf.mutateAsync(slug);
      showGuidePdfPreview(previewWindow, pdf);
    } catch {
      previewWindow.close();
      showToast({
        type: 'error',
        message: t('rescueGuide.download_failed'),
      });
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
          onView={() => handleView(item.slug)}
          fileFetchRequest={() => downloadGuidePdf.mutateAsync(item.slug)}
        />
      ))}
    </div>
  );
};
