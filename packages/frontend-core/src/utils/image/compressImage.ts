import { IMAGE_UPLOAD_RULES } from '@pawhaven/shared/types';
import imageCompression from 'browser-image-compression';

import { BYTES_PER_MB } from '../bytes/bytes.js';

export const DEFAULT_MAX_EDGE = IMAGE_UPLOAD_RULES.maxEdge;
export const DEFAULT_QUALITY = 0.8;
export const DEFAULT_MAX_BYTES = 1 * BYTES_PER_MB;
export const DEFAULT_OUTPUT_TYPE = 'image/jpeg';
export const TRANSPARENT_INPUT_TYPE = 'image/png';
export const TRANSPARENT_OUTPUT_TYPE = 'image/webp';

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface CompressImageOptions {
  maxEdge?: number;
  quality?: number;
  maxBytes?: number;
  outputType?: string;
}

export class ImageCompressionError extends Error {
  constructor(options: { cause?: unknown } = {}) {
    super('Image could not be compressed in the browser', options);
    this.name = 'ImageCompressionError';
  }
}

const defaultOutputType = (file: File): string =>
  file.type === TRANSPARENT_INPUT_TYPE
    ? TRANSPARENT_OUTPUT_TYPE
    : DEFAULT_OUTPUT_TYPE;

const withTypeExtension = (
  file: File,
  sourceName: string,
  outputType: string,
): File => {
  const contentType = file.type || outputType;
  const extension =
    EXTENSION_BY_CONTENT_TYPE[contentType] ??
    EXTENSION_BY_CONTENT_TYPE[outputType] ??
    'jpg';
  const baseName = sourceName.replace(/\.[^./\\]+$/, '') || 'image';

  return new File([file], `${baseName}.${extension}`, {
    type: contentType,
    lastModified: file.lastModified,
  });
};

export const compressImage = async (
  file: File,
  options: CompressImageOptions = {},
): Promise<File> => {
  const {
    maxEdge = DEFAULT_MAX_EDGE,
    quality = DEFAULT_QUALITY,
    maxBytes = DEFAULT_MAX_BYTES,
    outputType = defaultOutputType(file),
  } = options;

  try {
    const compressed = await imageCompression(file, {
      maxWidthOrHeight: maxEdge,
      initialQuality: quality,
      maxSizeMB: maxBytes / BYTES_PER_MB,
      useWebWorker: false,
      maxIteration: 10,
      fileType: outputType,
    });

    return withTypeExtension(compressed, file.name, outputType);
  } catch (cause) {
    throw new ImageCompressionError({ cause });
  }
};
