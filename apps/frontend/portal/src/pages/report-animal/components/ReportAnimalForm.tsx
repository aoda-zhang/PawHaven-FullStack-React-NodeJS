import { zodResolver } from '@hookform/resolvers/zod';
import type { AnimalReportDto } from '@pawhaven/shared/types';
import { Button, NotificationBanner } from '@pawhaven/ui';
import { CheckCircle } from 'lucide-react';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { AnimalBasicsSection } from './AnimalBasicsSection';
import { BehaviorContactSection } from './BehaviorContactSection';
import {
  createReportAnimalFormSchema,
  type ReportAnimalFormValues,
} from './reportAnimal.form.schema.js';

import { routePaths } from '@/app/router/routePaths';
import { useFileUploads } from '@/shared/hooks/useFileUploads';

interface ReportAnimalFormProps {
  onSubmit: (dto: AnimalReportDto) => void;
  isPending?: boolean;
  submittedCaseId?: string;
  submitErrorKey?: string | null;
}

export const ReportAnimalForm = ({
  onSubmit,
  isPending = false,
  submittedCaseId = '',
  submitErrorKey = null,
}: ReportAnimalFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [photoErrorKey, setPhotoErrorKey] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const form = useForm<ReportAnimalFormValues>({
    resolver: zodResolver(
      createReportAnimalFormSchema({
        colorRequired: t('reportAnimal.color_required'),
        addressRequired: t('reportAnimal.address_required'),
        photosInvalid: t('reportAnimal.photos_invalid'),
        photosFormat: t('common.imageUpload.format'),
        photosSize: t('reportAnimal.photos_size'),
        photosRequired: t('reportAnimal.photos_required'),
        photosMax: t('reportAnimal.photos_max'),
        otherRequired: t('reportAnimal.other_required'),
        sizeRequired: t('reportAnimal.size_required'),
        ageRequired: t('reportAnimal.age_required'),
        behaviorRequired: t('reportAnimal.behavior_required'),
        emailInvalid: t('reportAnimal.email_invalid'),
        descriptionRequired: t('reportAnimal.description_required'),
        descriptionMax: t('reportAnimal.description_max'),
      }),
    ),
    mode: 'onBlur',
    defaultValues: {
      animalType: 'cat',
      animalCount: 1,
      otherAnimalType: '',
      coatColor: '',
      age: null,
      size: null,
      behavior: null,
      address: '',
      latitude: null,
      longitude: null,
      photos: [],
      urgent: false,
      contactEmail: '',
      description: '',
    },
  });

  const { uploadingCount, startUploads, ensureUploaded } = useFileUploads({
    endpoint: '/document/files',
    folder: 'report-animal',
    onError: () => setPhotoErrorKey('reportAnimal.photos_upload_failed'),
  });

  const handleFilesSelected = (files: File[]) => {
    setPhotoErrorKey(null);
    startUploads(files);
  };

  const isUploading = uploadingCount > 0;
  const isBusy = isUploading || compressing;

  const handleSubmit = async (values: ReportAnimalFormValues) => {
    if (isBusy) return;

    setPhotoErrorKey(null);

    if (!values.age || !values.size || !values.behavior) {
      return;
    }

    const description = values.description?.trim() ?? '';
    const isUrgent = values.urgent;

    let reporterPhotos: string[];
    try {
      reporterPhotos = await Promise.all(
        values.photos.map((file) => ensureUploaded(file)),
      );
    } catch {
      setPhotoErrorKey('reportAnimal.photos_upload_failed');
      return;
    }

    const dto: AnimalReportDto = {
      animalType:
        values.animalType === 'other'
          ? values.otherAnimalType
          : values.animalType,
      age: values.age,
      size: values.size,
      animalCount: values.animalCount,
      appearance: {
        color: values.coatColor,
      },
      location: {
        address: values.address,
        ...(values.latitude !== null && values.longitude !== null
          ? { latitude: values.latitude, longitude: values.longitude }
          : {}),
      },
      status: isUrgent ? 'dangerous' : 'other',
      statusDescription: values.behavior ?? '',
      reporterPhotos,
      description,
      contactInfo: {
        ...(values.contactEmail.trim()
          ? { email: values.contactEmail.trim() }
          : {}),
      },
    };

    onSubmit(dto);
  };

  if (submittedCaseId) {
    return (
      <div className="bg-card border-border rounded-card-large border p-8 text-center shadow-sm">
        <div className="bg-success-light mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full">
          <CheckCircle className="text-success h-8 w-8" />
        </div>
        <h1 className="text-foreground mb-2 text-2xl font-bold">
          {t('reportAnimal.success_title')}
        </h1>
        <p className="text-text-secondary mb-4 text-sm">
          {t('reportAnimal.case_number_prefix')}
          {submittedCaseId}
        </p>
        <p className="text-text-secondary mb-6 text-sm">
          {t('reportAnimal.success_volunteers')}
        </p>
        <Button
          type="button"
          onClick={() => navigate(routePaths.home)}
          className="rounded-button-large w-full"
        >
          {t('reportAnimal.success_home')}
        </Button>
      </div>
    );
  }

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(handleSubmit)}>
        <div className="bg-card border-border rounded-card-large mb-6 border p-6 shadow-sm">
          <h2 className="text-foreground mb-1 text-lg font-semibold">
            {t('reportAnimal.basics_title')}
          </h2>
          <p className="text-text-secondary mb-5 text-sm">
            {t('reportAnimal.basics_subtitle')}
          </p>
          <AnimalBasicsSection
            onFilesSelected={handleFilesSelected}
            onProcessingChange={setCompressing}
            photoError={photoErrorKey ? t(photoErrorKey) : undefined}
          />
        </div>

        <div className="bg-card border-border rounded-card-large mb-6 border p-6 shadow-sm">
          <h2 className="text-foreground mb-1 text-lg font-semibold">
            {t('reportAnimal.behavior_title')}
          </h2>
          <p className="text-text-secondary mb-5 text-sm">
            {t('reportAnimal.behavior_subtitle')}
          </p>
          <BehaviorContactSection />
        </div>

        {submitErrorKey && (
          <NotificationBanner
            banner={{
              type: 'error',
              message: t(submitErrorKey),
              bannerWrapClassNames: 'mb-4 rounded-panel border lg:px-4',
            }}
          />
        )}

        <Button
          type="submit"
          loading={isPending}
          disabled={isPending || isBusy}
          className="rounded-button-large w-full"
        >
          {isPending ? t('reportAnimal.submitting') : t('reportAnimal.submit')}
        </Button>
      </form>
    </FormProvider>
  );
};
