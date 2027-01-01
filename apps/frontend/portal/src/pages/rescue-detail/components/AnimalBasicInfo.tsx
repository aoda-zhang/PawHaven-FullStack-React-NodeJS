import { formatDateTime } from '@pawhaven/frontend-core/utils';
import type { RescueDetail } from '@pawhaven/shared/types';
import { cn } from '@pawhaven/ui';
import { Clock, PawPrint } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { InfoTile } from './InfoTile';

import {
  AGE_LABEL_KEYS,
  ANIMAL_TYPE_LABEL_KEYS,
  BEHAVIOR_LABEL_KEYS,
  SIZE_LABEL_KEYS,
  resolveLabelKey,
} from '@/shared/constants/animalLabelKeys';

interface AnimalBasicInfoProps {
  animal: RescueDetail;
  className?: string;
}

export const AnimalBasicInfo = ({
  animal,
  className,
}: AnimalBasicInfoProps) => {
  const { t, i18n } = useTranslation();

  const animalTypeLabel = t(
    resolveLabelKey(ANIMAL_TYPE_LABEL_KEYS, animal.animalType),
  );
  const sizeLabel = animal.size
    ? t(resolveLabelKey(SIZE_LABEL_KEYS, animal.size))
    : '';
  const ageLabel = animal.age
    ? t(resolveLabelKey(AGE_LABEL_KEYS, animal.age))
    : '';
  const behaviorLabel = animal.behavior
    ? t(BEHAVIOR_LABEL_KEYS[animal.behavior])
    : (animal.statusDescription ?? '');

  const infoItems: Array<{ label: string; value: ReactNode; show?: boolean }> =
    [
      {
        label: t('rescueCases.info_animal'),
        value: (
          <span className="flex items-center gap-2">
            <PawPrint
              className="text-primary h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">{animalTypeLabel}</span>
          </span>
        ),
      },
      {
        label: t('rescueDetail.size'),
        value: sizeLabel,
        show: !!animal.size,
      },
      {
        label: t('rescueDetail.animal_count'),
        value: t('rescueDetail.animal_count_value', {
          count: animal.animalCount,
        }),
        show: animal?.animalCount > 0,
      },
      {
        label: t('rescueDetail.coat_color'),
        value: animal.appearance?.color,
        show: !!animal.appearance?.color,
      },
      {
        label: t('rescueDetail.age'),
        value: ageLabel,
        show: !!animal.age,
      },
      {
        label: t('reportAnimal.behavior_label'),
        value: behaviorLabel,
        show: !!behaviorLabel,
      },
      {
        label: t('rescueCases.info_reported'),
        value: (
          <span className="flex items-center gap-2">
            <Clock
              className="text-primary h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">
              {formatDateTime(animal.reportedAt, i18n.language)}
            </span>
          </span>
        ),
      },
    ];

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        {infoItems
          .filter((item) => item.show !== false)
          .map((item) => (
            <InfoTile key={item.label} label={item.label} value={item.value} />
          ))}
      </div>
    </div>
  );
};
