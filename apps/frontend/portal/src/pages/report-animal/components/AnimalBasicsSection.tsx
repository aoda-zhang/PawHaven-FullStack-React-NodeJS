import { FormInput, FormRadio } from '@pawhaven/ui/form';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AnimalCountStepper } from './AnimalCountStepper';
import { LocationSection } from './LocationSection';
import { PhotoUpload } from './PhotoUpload';
import type { ReportAnimalFormValues } from './reportAnimal.form.schema.js';
import { ANIMAL_TYPES, RescueAgeValues, SIZES } from './types';

import {
  AGE_LABEL_KEYS,
  ANIMAL_TYPE_LABEL_KEYS,
  SIZE_LABEL_KEYS,
} from '@/shared/constants/animalLabelKeys';

interface AnimalBasicsSectionProps {
  onFilesSelected: (files: File[]) => void;
  onProcessingChange?: (processing: boolean) => void;
  photoError?: string;
}

export const AnimalBasicsSection = ({
  onFilesSelected,
  onProcessingChange,
  photoError,
}: AnimalBasicsSectionProps) => {
  const { t } = useTranslation();
  const { control } = useFormContext<ReportAnimalFormValues>();
  const animalType = useWatch({ control, name: 'animalType' });

  return (
    <div className="space-y-5">
      <LocationSection />

      <FormRadio
        name="animalType"
        label={t('reportAnimal.animal_type')}
        options={ANIMAL_TYPES.map((a) => ({
          value: a.value,
          label: t(ANIMAL_TYPE_LABEL_KEYS[a.value]),
        }))}
        required
      />

      {animalType === 'other' && (
        <FormInput
          name="otherAnimalType"
          label={t('reportAnimal.other_label')}
          placeholder={t('reportAnimal.other_placeholder')}
          required
        />
      )}

      <AnimalCountStepper label={t('reportAnimal.count_label')} />

      <FormInput
        name="coatColor"
        label={t('reportAnimal.color_label')}
        placeholder={t('reportAnimal.color_placeholder')}
        required
      />

      <FormRadio
        name="size"
        label={t('reportAnimal.size_label')}
        options={SIZES.map((s) => ({
          value: s.value,
          label: t(SIZE_LABEL_KEYS[s.value]),
        }))}
        required
      />

      <FormRadio
        name="age"
        label={t('reportAnimal.age_label')}
        options={RescueAgeValues.map((a) => ({
          value: a,
          label: t(AGE_LABEL_KEYS[a]),
        }))}
        required
      />

      <PhotoUpload
        onFilesSelected={onFilesSelected}
        onProcessingChange={onProcessingChange}
        uploadError={photoError}
      />
    </div>
  );
};
