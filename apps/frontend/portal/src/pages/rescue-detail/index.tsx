import type { GuideSlug } from '@pawhaven/shared/types';
import { showToast } from '@pawhaven/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { rescueDetailQueryOptions } from './api/rescueDetail.queries';
import { RescueDetailContent } from './components/RescueDetailContent';

import {
  createGuidePdfPreviewWindow,
  showGuidePdfPreview,
  useDownloadGuidePdf,
} from '@/modules/guide';

export const RescueDetail = () => {
  const { animalID = '' } = useParams<{ animalID: string }>();
  const { data: animal } = useSuspenseQuery(rescueDetailQueryOptions(animalID));
  const { t } = useTranslation();
  const downloadGuidePdf = useDownloadGuidePdf();

  const handleViewGuide = async (slug: GuideSlug) => {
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

  return (
    <RescueDetailContent animal={animal} onViewGuide={handleViewGuide} />
  );
};
