import { formatDateTime } from '@pawhaven/frontend-core';
import type { RescueDetail as RescueDetailData } from '@pawhaven/shared/types';
import type { GuideSlug } from '@pawhaven/shared/types';
import { Button, Carousel, showToast } from '@pawhaven/ui';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { AnimalBasicInfo } from './AnimalBasicInfo';
import { AnimalFollow } from './AnimalFollow';
import { RelevantGuides } from './RelevantGuides';
import { RescueTimeline } from './RescueTimeline';

import {
  createGuidePdfPreviewWindow,
  showGuidePdfPreview,
  useDownloadGuidePdf,
} from '@/modules/guide';
import {
  ANIMAL_TYPE_LABEL_KEYS,
  resolveLabelKey,
} from '@/shared/constants/animalLabelKeys';
import { getRescueStatusColor } from '@/shared/utils/rescue-status/getRescueStatusColor';
import { getRescueStatusLabelKey } from '@/shared/utils/rescue-status/getRescueStatusLabelKey';

export const RescueDetailContent = ({
  animal,
}: {
  animal: RescueDetailData;
}) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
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

  const handleBack = () => navigate(-1);

  const animalTypeLabel = t(
    resolveLabelKey(ANIMAL_TYPE_LABEL_KEYS, animal.animalType),
  );

  const timelineUpdates = [
    {
      status: t('rescueDetail.timeline_reported'),
      time: formatDateTime(animal.reportedAt, i18n.language),
      description: animal.description ?? animal.statusDescription ?? '',
      author: animal.reporter.reporterName ?? t('common.anonymous'),
    },
  ];

  return (
    <div className="mx-auto max-w-3xl py-6">
      <Button
        type="button"
        variant="ghost"
        onClick={handleBack}
        className="text-text-secondary mb-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('rescueCases.back_to_cases')}
      </Button>

      {animal.photos.length > 0 && (
        <div className="rounded-card-large relative mb-4 h-48 overflow-hidden sm:h-60">
          <Carousel
            images={animal.photos}
            autoplay
            loop
            previousLabel={t('rescueDetail.carousel_previous')}
            nextLabel={t('rescueDetail.carousel_next')}
            className="h-full w-full"
          />

          <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-row gap-1.5">
            <span className="text-foreground bg-card/90 inline-flex items-center rounded-full px-2 py-0.5 text-xs shadow-sm">
              <span
                className={`h-1.5 w-1.5 rounded-full ${getRescueStatusColor({ status: animal.status, prefix: 'bg' }) ?? 'bg-text-tertiary'}`}
              />
              {t(getRescueStatusLabelKey(animal.status))}
            </span>
          </div>

          <div className="from-foreground/70 pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t to-transparent p-4">
            <p className="text-text-inverse text-2xl font-bold drop-shadow-sm">
              {animalTypeLabel}
            </p>
            {animal.location?.address && (
              <p className="text-text-inverse/90 mt-1 flex items-center gap-1 text-sm">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {animal.location.address}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="bg-card border-border rounded-card-large border p-5 shadow-sm sm:p-6">
            <h2 className="text-foreground mb-5 font-serif text-lg font-semibold">
              {t('rescueDetail.basic_info')}
            </h2>
            {animal.description && (
              <p className="text-text-secondary mb-4 text-sm">
                {animal.description}
              </p>
            )}
            <AnimalBasicInfo animal={animal} />
          </section>
          <RescueTimeline updates={timelineUpdates} />
        </div>
        <div className="space-y-4">
          <AnimalFollow animalId={animal.id} />

          <RelevantGuides onViewGuide={handleViewGuide} />
        </div>
      </div>
    </div>
  );
};
