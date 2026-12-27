import { showToast } from '@pawhaven/ui';
import { useTranslation } from 'react-i18next';

import type { GuideSlug } from '@pawhaven/shared/types';

import { useDownloadGuidePdf } from '../api/guidePdf.mutations';
import { showGuidePdfPreview } from './guidePdf';

export const useGuidePdfPreview = (slug: GuideSlug) => {
  const { t } = useTranslation();
  const downloadGuidePdf = useDownloadGuidePdf(slug);

  const viewGuide = () => {
    downloadGuidePdf.mutate(undefined, {
      onSuccess: (pdf) => {
        if (!showGuidePdfPreview(pdf)) {
          showToast({
            type: 'error',
            message: t('rescueGuide.download_failed'),
          });
        }
      },
    });
  };

  return {
    isPending: downloadGuidePdf.isPending,
    viewGuide,
  };
};
