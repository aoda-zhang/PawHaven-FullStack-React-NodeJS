import { cn } from '@pawhaven/ui';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { BYTES_PER_MB } from '../../utils/bytes/bytes.js';

import {
  DEFAULT_ACCEPT,
  DEFAULT_ACCEPTED_TYPES,
  DEFAULT_MAX,
  DEFAULT_MAX_SIZE_BYTES,
  EMPTY_FILES,
} from './defaults.js';
import type { Problem } from './fileProcessing.js';
import { PreviewGrid } from './PreviewGrid.js';
import type { MultiImageUploadProps } from './types.js';
import { useFileSelection } from './useFileSelection.js';

export type { MultiImageUploadProps } from './types.js';

export const MultiImageUpload = ({
  value,
  onChange,
  error,
  uploadError,
  max = DEFAULT_MAX,
  maxSizeBytes = DEFAULT_MAX_SIZE_BYTES,
  maxOriginalSizeBytes,
  compress = false,
  processingLabel,
  onProcessingChange,
  acceptedTypes = DEFAULT_ACCEPTED_TYPES,
  accept = DEFAULT_ACCEPT,
  required = false,
  label,
  hint,
  addLabel,
  removeLabel,
  className,
}: MultiImageUploadProps) => {
  const { t } = useTranslation();
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const uploadErrorId = `${inputId}-upload-error`;
  const inputRef = useRef<HTMLInputElement>(null);

  const files = value ?? EMPTY_FILES;
  const maxSizeMb = Math.floor(maxSizeBytes / BYTES_PER_MB);
  const maxOriginalSizeMb = maxOriginalSizeBytes
    ? Math.floor(maxOriginalSizeBytes / BYTES_PER_MB)
    : 0;

  const problemMessages: Record<Problem, string> = {
    format: t('common.imageUpload.format'),
    original: t('common.imageUpload.original_too_large', {
      maxSize: maxOriginalSizeMb,
    }),
    compression: t('common.imageUpload.compress_failed'),
    size: t('common.imageUpload.size', { maxSize: maxSizeMb }),
  };

  const { previews, processing, localError, addFiles, removeFile } =
    useFileSelection({
      files,
      onChange,
      max,
      maxSizeBytes,
      maxOriginalSizeBytes,
      compress,
      acceptedTypes,
      tooManyMessage: t('common.imageUpload.too_many', { max }),
      problemMessages,
      onProcessingChange,
    });

  const showProcessing = processing && compress !== false;
  const resolvedError = error ?? localError;
  const describedBy =
    [hint && hintId, resolvedError && errorId, uploadError && uploadErrorId]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-foreground mb-1.5 block text-sm font-medium"
        >
          {label}
          {required && (
            <span className="text-error ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {hint && (
        <p id={hintId} className="text-text-secondary mb-3 text-xs">
          {hint}
        </p>
      )}
      {uploadError && (
        <p id={uploadErrorId} role="alert" className="text-error mb-3 text-xs">
          {uploadError}
        </p>
      )}
      <PreviewGrid
        previews={previews}
        max={max}
        addDisabled={showProcessing}
        addLabel={addLabel}
        removeLabel={removeLabel}
        onAdd={() => {
          if (!processing) {
            inputRef.current?.click();
          }
        }}
        onRemove={removeFile}
      />
      <p className="text-text-secondary mt-2 text-xs" aria-live="polite">
        {showProcessing
          ? (processingLabel ?? t('common.imageUpload.processing'))
          : t('common.imageUpload.count', { count: previews.length, max })}
      </p>
      {resolvedError && (
        <p
          id={errorId}
          className={cn(
            'mt-1 text-xs',
            error ? 'text-error' : 'text-text-secondary',
          )}
        >
          {resolvedError}
        </p>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple
        hidden
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={async (e) => {
          const selected = Array.from(e.target.files ?? []);
          if (inputRef.current) {
            inputRef.current.value = '';
          }
          await addFiles(selected);
        }}
      />
    </div>
  );
};
