import { AnimalStatusSchema } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { rescueCasesQueryOptions } from './api/rescueCases.queries';
import type { FilterStatus } from './types';

import { routePaths } from '@/app/router/routePaths';
import { RescueCasesSection } from '@/shared/components/rescue-cases/RescueCasesSection';

const FILTER_ALL: FilterStatus = 'all';

const FILTER_OPTIONS: Array<{ value: FilterStatus; labelKey: string }> = [
  { value: FILTER_ALL, labelKey: 'rescueCases.filter_all' },
  {
    value: AnimalStatusSchema.enum.needsHelp,
    labelKey: 'rescueStatus.needs_help',
  },
  {
    value: AnimalStatusSchema.enum.rescueInProgress,
    labelKey: 'rescueStatus.rescue_in_progress',
  },
];

const RescueCasesPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: cases } = useSuspenseQuery(rescueCasesQueryOptions());
  const [activeFilter, setActiveFilter] = useState<FilterStatus>(FILTER_ALL);

  const displayedCases =
    activeFilter === FILTER_ALL
      ? cases
      : cases.filter((c) => c.status === activeFilter);

  const handleCaseClick = (id: string) => {
    navigate(
      routePaths.rescueCaseDetail.replace(':animalID', encodeURIComponent(id)),
    );
  };

  return (
    <div className="max-w-6xl px-4">
      <div className="flex gap-1 overflow-x-auto pt-10">
        {FILTER_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            onClick={() => setActiveFilter(option.value)}
            variant={activeFilter === option.value ? 'default' : 'outline'}
            className="rounded-full"
          >
            {t(option.labelKey)}
          </Button>
        ))}
      </div>
      <RescueCasesSection
        cases={displayedCases}
        onCaseClick={handleCaseClick}
      />
    </div>
  );
};

export { RescueCasesPage };
