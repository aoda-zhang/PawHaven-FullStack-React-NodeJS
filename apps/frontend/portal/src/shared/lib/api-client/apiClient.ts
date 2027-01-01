import { createApiClient } from '@pawhaven/frontend-core';
import {
  fileUploadResultSchema,
  type FileUploadResult,
} from '@pawhaven/shared/types';

import { loadConfig } from '@/config';

export const FILE_UPLOAD_TIMEOUT_MS = 60_000;

/**
 * Create a single shared API client instance for this app.
 * Ensures all API requests share the same configuration.
 *
 * Authentication is backend-driven.
 * frontend-core normalizes request errors; the App-level QueryClient callback handles 401 redirects.
 */
export const apiClient = createApiClient({
  timeout: loadConfig()?.api?.timeout,
  baseURL: '/api',
});

interface UploadFilesOptions {
  endpoint: string;
  folder?: string;
}

export const uploadFiles = (
  files: File[],
  { endpoint, folder }: UploadFilesOptions,
): Promise<FileUploadResult> => {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));
  if (folder) {
    formData.append('folder', folder);
  }
  return apiClient
    .post<unknown, FormData>(endpoint, formData, {
      timeout: FILE_UPLOAD_TIMEOUT_MS,
    })
    .then((result) => fileUploadResultSchema.parse(result));
};
