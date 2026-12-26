import type { GuideSlug } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { BookOpen } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

const GuidePdfPreviewDialog = lazy(() =>
  import('@/modules/guide').then(({ GuidePdfPreviewDialog: Component }) => ({
    default: Component,
  })),
);

interface Guide {
  icon: string;
  titleKey: string;
  readTimeKey: string;
  pdfSlug: GuideSlug;
  pdfTitleKey: string;
}

const GUIDES: Guide[] = [
  {
    icon: '🚨',
    titleKey: 'rescueDetail.guide_injured',
    readTimeKey: 'rescueDetail.guide_injured_read',
    pdfSlug: 'injuryResponse',
    pdfTitleKey: 'rescueGuide.documents.injuryResponse.title',
  },
  {
    icon: '🐱',
    titleKey: 'rescueDetail.guide_kitten',
    readTimeKey: 'rescueDetail.guide_kitten_read',
    pdfSlug: 'kittenCare',
    pdfTitleKey: 'rescueGuide.documents.kittenCare.title',
  },
  {
    icon: '🚗',
    titleKey: 'rescueGuide.documents.firstAid.title',
    readTimeKey: 'rescueDetail.guide_vehicle_read',
    pdfSlug: 'firstAid',
    pdfTitleKey: 'rescueGuide.documents.firstAid.title',
  },
];

export const RelevantGuides = () => {
  const { t } = useTranslation();
  const [selectedGuide, setSelectedGuide] = useState<Guide | null>(null);

  return (
    <>
      <section className="border-border rounded-card-large border p-5 shadow-sm sm:p-6">
        <h2 className="text-text-secondary mb-4 flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {t('rescueDetail.relevant_guides')}
        </h2>

        <div className="space-y-3">
          {GUIDES.map((guide) => (
            <Button
              key={guide.titleKey}
              type="button"
              variant="outline"
              onClick={() => setSelectedGuide(guide)}
              className="hover:border-primary h-auto w-full items-start justify-start gap-3 border-transparent bg-transparent p-3 text-left whitespace-normal shadow-none hover:bg-transparent"
            >
              <span className="text-lg" aria-hidden="true">
                {guide.icon}
              </span>
              <div>
                <p className="text-foreground text-sm font-medium">
                  {t(guide.titleKey)}
                </p>
                <p className="text-text-secondary text-xs">
                  {t(guide.readTimeKey)}
                </p>
              </div>
            </Button>
          ))}
        </div>
      </section>

      {selectedGuide && (
        <Suspense fallback={null}>
          <GuidePdfPreviewDialog
            open
            onOpenChange={(open) => {
              if (!open) setSelectedGuide(null);
            }}
            template={selectedGuide.pdfSlug}
            title={t(selectedGuide.pdfTitleKey)}
            fileName={`${selectedGuide.pdfSlug}.pdf`}
          />
        </Suspense>
      )}
    </>
  );
};
