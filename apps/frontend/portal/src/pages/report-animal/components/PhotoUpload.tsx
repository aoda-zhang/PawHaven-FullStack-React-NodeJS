import {
  BYTES_PER_MB,
  DEFAULT_MAX_EDGE,
  MultiImageUpload,
} from '@pawhaven/frontend-core';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  REPORT_PHOTO_LIMITS,
  type ReportAnimalFormValues,
} from './reportAnimal.form.schema.js';

const PHOTO_COMPRESSION = {
  maxEdge: DEFAULT_MAX_EDGE,
  quality: 0.8,
  maxBytes: BYTES_PER_MB,
} as const;

interface PhotoUploadProps {
  onFilesSelected: (files: File[]) => void;
  onProcessingChange?: (processing: boolean) => void;
  uploadError?: string;
}

export const PhotoUpload = ({
  onFilesSelected,
  onProcessingChange,
  uploadError,
}: PhotoUploadProps) => {
  const { t } = useTranslation();
  const { field, fieldState } = useController<ReportAnimalFormValues, 'photos'>(
    {
      name: 'photos',
    },
  );

  return (
    <MultiImageUpload
      value={field.value ?? []}
      onChange={(files) => {
        field.onChange(files);
        onFilesSelected(files);
      }}
      onProcessingChange={onProcessingChange}
      error={fieldState.error?.message}
      uploadError={uploadError}
      required
      max={REPORT_PHOTO_LIMITS.max}
      maxSizeBytes={REPORT_PHOTO_LIMITS.maxSizeBytes}
      maxOriginalSizeBytes={REPORT_PHOTO_LIMITS.maxOriginalSizeBytes}
      compress={PHOTO_COMPRESSION}
      processingLabel={t('common.imageUpload.processing')}
      acceptedTypes={REPORT_PHOTO_LIMITS.acceptedTypes}
      accept={REPORT_PHOTO_LIMITS.accept}
      label={t('reportAnimal.photos_label')}
      hint={t('reportAnimal.photos_hint')}
    />
  );
};
