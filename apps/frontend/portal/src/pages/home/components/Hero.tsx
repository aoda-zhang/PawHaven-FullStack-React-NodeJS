import type { HeroStats } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { ChevronRight } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { routePaths } from '@/app/router/routePaths';

interface HeroProps {
  heroStats: HeroStats;
  enableAdoption: boolean;
  onAdoptClick: () => void;
}

export const Hero = ({
  heroStats,
  enableAdoption,
  onAdoptClick,
}: HeroProps) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const stats = [
    {
      value: heroStats.totalRescues.toLocaleString(),
      labelKey: 'home.hero_stat_rescues',
    },
    ...(enableAdoption
      ? [
          {
            value: heroStats.totalAdopted.toLocaleString(),
            labelKey: 'home.hero_stat_adopted',
          },
        ]
      : []),
    {
      value: heroStats.totalVolunteers.toLocaleString(),
      labelKey: 'home.hero_stat_volunteers',
    },
  ] as const;

  return (
    <section
      aria-label={t('home.hero_aria_label')}
      className="bg-hero-bg full-width flex min-h-96 flex-col items-center gap-10 px-4 py-10 sm:px-8 lg:min-h-[var(--size-hero-height)] lg:flex-row lg:gap-10 lg:px-28 lg:py-0"
    >
      <div className="flex w-full flex-col lg:w-7/12">
        <h1 className="text-dark-text text-hero">
          <Trans
            i18nKey="home.hero_headline"
            key={i18n.language}
            components={{
              highlight: <em className="text-primary not-italic" />,
            }}
          />
        </h1>

        <p className="text-body-text text-body mt-4 max-w-95">
          {t('home.hero_subtitle')}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            className="font-semibold"
            onClick={() => navigate(routePaths.reportAnimal)}
          >
            <span className="flex items-center gap-1">
              {t('home.hero_report_cta')}
              <ChevronRight className="h-4 w-4" />
            </span>
          </Button>
          {enableAdoption && (
            <Button
              type="button"
              variant="link"
              className="text-dark-text"
              onClick={onAdoptClick}
            >
              {t('home.hero_adopt_cta')}
            </Button>
          )}
        </div>

        <div className="divide-dark-text/15 text-dark-text mt-10 flex flex-row divide-x">
          {stats.map((stat) => (
            <div
              key={stat.labelKey}
              className="flex flex-col px-2 py-0 first:pl-0 last:pr-0 sm:px-6 sm:first:pl-0 sm:last:pr-0"
            >
              <span className="sm:stat-text text-xl">{stat.value}</span>
              <span className="text-stat-labels mt-1 text-xs">
                {t(stat.labelKey)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative hidden w-full lg:block lg:w-5/12">
        <picture>
          <source srcSet="/images/hero-banner.webp" type="image/webp" />
          <img
            src="/images/hero-rescue.jpg"
            alt={t('home.hero_image_alt')}
            className="rounded-card-large h-96 w-full object-cover lg:h-[var(--size-hero-height)]"
            width={640}
            height={480}
            fetchPriority="high"
          />
        </picture>
      </div>
    </section>
  );
};
