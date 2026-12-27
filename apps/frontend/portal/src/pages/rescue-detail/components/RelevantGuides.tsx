import type { GuideSlug } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { BookOpen, LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useGuidePdfPreview } from '@/shared/widgets/guide';

interface Guide {
  icon: string;
  titleKey: string;
  readTimeKey: string;
  slug: GuideSlug;
}

interface RelevantGuideItemProps {
  guide: Guide;
}

const GUIDES: Guide[] = [
  {
    icon: '🚨',
    titleKey: 'rescueDetail.guide_injured',
    readTimeKey: 'rescueDetail.guide_injured_read',
    slug: 'injuryResponse',
  },
  {
    icon: '🐱',
    titleKey: 'rescueDetail.guide_kitten',
    readTimeKey: 'rescueDetail.guide_kitten_read',
    slug: 'kittenCare',
  },
  {
    icon: '🚗',
    titleKey: 'rescueGuide.documents.firstAid.title',
    readTimeKey: 'rescueDetail.guide_vehicle_read',
    slug: 'firstAid',
  },
];

const RelevantGuideItem = ({ guide }: RelevantGuideItemProps) => {
  const { t } = useTranslation();
  const { isPending, viewGuide } = useGuidePdfPreview(guide.slug);

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={viewGuide}
      className="hover:border-primary h-auto w-full items-start justify-start gap-3 border-transparent bg-transparent p-3 text-left whitespace-normal shadow-none hover:bg-transparent"
    >
      {isPending ? (
        <LoaderCircle
          className="size-4 shrink-0 animate-spin"
          aria-hidden="true"
        />
      ) : (
        <span className="text-lg" aria-hidden="true">
          {guide.icon}
        </span>
      )}
      <div>
        <p className="text-foreground text-sm font-medium">
          {t(guide.titleKey)}
        </p>
        <p className="text-text-secondary text-xs">
          {t(guide.readTimeKey)}
        </p>
      </div>
    </Button>
  );
};

export const RelevantGuides = () => {
  const { t } = useTranslation();

  return (
    <section className="border-border rounded-card-large border p-5 shadow-sm sm:p-6">
      <h2 className="text-text-secondary mb-4 flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
        <BookOpen className="h-4 w-4" aria-hidden="true" />
        {t('rescueDetail.relevant_guides')}
      </h2>

      <div className="space-y-3">
        {GUIDES.map((guide) => (
          <RelevantGuideItem key={guide.slug} guide={guide} />
        ))}
      </div>
    </section>
  );
};
