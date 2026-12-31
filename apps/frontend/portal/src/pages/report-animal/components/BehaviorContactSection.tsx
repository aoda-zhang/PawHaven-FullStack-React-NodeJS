import {
  FormCheckbox,
  FormInput,
  FormRadio,
  FormTextArea,
} from '@pawhaven/ui/form';
import { AlertTriangle } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BEHAVIORS } from './types';
import type { ReportAnimalFormValues } from './reportAnimal.form.schema.js';

import { BEHAVIOR_LABEL_KEYS } from '@/shared/constants/animalLabelKeys';

export const BehaviorContactSection = () => {
  const { t } = useTranslation();
  const { control } = useFormContext<ReportAnimalFormValues>();
  const urgent = useWatch({ control, name: 'urgent' });
  const isUrgent = !!urgent;

  return (
    <div className="space-y-5">
      <FormRadio
        name="behavior"
        label={t('reportAnimal.behavior_label')}
        options={BEHAVIORS.map((b) => ({
          value: b.value,
          label: t(BEHAVIOR_LABEL_KEYS[b.value]),
        }))}
        required
      />

      <div className="bg-error-light border-error/20 rounded-panel flex items-start gap-2 border p-3 text-sm">
        <AlertTriangle className="text-error mt-0.5 h-4 w-4 flex-shrink-0" />
        <span className="text-foreground">
          {t('reportAnimal.emergency_note')}
        </span>
      </div>

      <FormTextArea
        name="description"
        label={t('reportAnimal.description_label')}
        placeholder={t('reportAnimal.description_placeholder')}
        required
        className="w-full"
      />

      <FormCheckbox name="urgent" label={t('reportAnimal.urgent_toggle')} />

      {isUrgent && (
        <div className="bg-primary-light border-primary/30 rounded-panel flex items-start gap-2 border p-3 text-sm">
          <AlertTriangle className="text-primary mt-0.5 h-4 w-4 flex-shrink-0" />
          <span className="text-foreground">
            {t('reportAnimal.response_note')}
          </span>
        </div>
      )}

      <div className="space-y-2">
        <FormInput
          name="contactEmail"
          label={t('reportAnimal.email_label')}
          type="email"
          autoComplete="email"
        />
        <p className="text-text-secondary text-sm">
          {t('reportAnimal.email_recommended')}
        </p>
      </div>

      <div className="bg-info-light border-info/30 rounded-panel p-3 text-xs leading-relaxed">
        <span className="text-foreground">{t('reportAnimal.privacy')}</span>
      </div>
    </div>
  );
};
