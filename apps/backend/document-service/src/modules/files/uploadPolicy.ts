import { randomUUID } from 'node:crypto';

import { BadRequestException } from '@nestjs/common';
import { detectImageType } from '@pawhaven/backend-core/utils';

export const FILE_UPLOAD_LIMITS = {
  max: 5,
  maxSizeBytes: 4 * 1024 * 1024,
  allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

export const IMAGE_NORMALIZATION_MAX_EDGE = 2000;

const DEFAULT_FOLDER = 'uploads';

const toShortUuid = (): string =>
  Buffer.from(randomUUID().replace(/-/g, ''), 'hex').toString('base64url');

const sanitizeFolder = (folder?: string): string => {
  const segments = (folder ?? '')
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .map((segment) => segment.replace(/[^a-zA-Z0-9._-]/g, '-'));

  return segments.length > 0 ? segments.join('/') : DEFAULT_FOLDER;
};

export const createStorageKey = (
  folder: string | undefined,
  extension: string,
): string => `${sanitizeFolder(folder)}/${toShortUuid()}.${extension}`;

export const resolveContentType = (file: Express.Multer.File): string => {
  const detected = detectImageType(file.buffer);
  const allowed = FILE_UPLOAD_LIMITS.allowedContentTypes;

  if (
    !detected ||
    detected !== file.mimetype ||
    !allowed.some((type) => type === detected)
  ) {
    throw new BadRequestException(
      'File content does not match an allowed image type',
    );
  }

  return detected;
};
