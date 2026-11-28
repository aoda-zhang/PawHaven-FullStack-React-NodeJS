import type { CompressImageOptions } from '../../utils/image/compressImage.js';

export interface MultiImageUploadProps {
  value: File[];
  onChange: (files: File[]) => void;
  error?: string;
  uploadError?: string;
  max?: number;
  maxSizeBytes?: number;
  maxOriginalSizeBytes?: number;
  compress?: CompressImageOptions | false;
  processingLabel?: string;
  onProcessingChange?: (processing: boolean) => void;
  acceptedTypes?: readonly string[];
  accept?: string;
  required?: boolean;
  label?: string;
  hint?: string;
  addLabel?: string;
  removeLabel?: string;
  className?: string;
}
