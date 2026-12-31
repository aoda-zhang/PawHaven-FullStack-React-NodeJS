import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { IMAGE_NORMALIZATION_MAX_EDGE } from './uploadPolicy.js';

const MAX_OUTPUT_EDGE = IMAGE_NORMALIZATION_MAX_EDGE;
const OUTPUT_QUALITY = 82;
const MAX_INPUT_PIXELS = 16_000_000;
const WHITE_BACKGROUND = '#ffffff';

type SharpFactory = (typeof import('sharp'))['default'];
type SharpPipeline = ReturnType<SharpFactory>;

export interface NormalizedImage {
  buffer: Buffer;
  contentType: string;
  extension: string;
}

const loadSharp = async (): Promise<SharpFactory> => {
  try {
    const sharp = await import('sharp');
    return sharp.default;
  } catch {
    throw new ServiceUnavailableException('Image processing is unavailable');
  }
};

const createPipeline = (sharp: SharpFactory, buffer: Buffer): SharpPipeline =>
  sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({
    width: MAX_OUTPUT_EDGE,
    height: MAX_OUTPUT_EDGE,
    fit: 'inside',
    withoutEnlargement: true,
  });

const encode = async (
  pipeline: SharpPipeline,
  contentType: string,
): Promise<NormalizedImage> => {
  if (contentType === 'image/webp') {
    return {
      buffer: await pipeline.webp({ quality: OUTPUT_QUALITY }).toBuffer(),
      contentType: 'image/webp',
      extension: 'webp',
    };
  }

  return {
    buffer: await pipeline
      .flatten({ background: WHITE_BACKGROUND })
      .jpeg({ quality: OUTPUT_QUALITY, mozjpeg: true })
      .toBuffer(),
    contentType: 'image/jpeg',
    extension: 'jpg',
  };
};

@Injectable()
export class ImageNormalizer {
  async normalize(
    buffer: Buffer,
    contentType: string,
  ): Promise<NormalizedImage> {
    const sharp = await loadSharp();

    try {
      return await encode(createPipeline(sharp, buffer), contentType);
    } catch {
      throw new BadRequestException('Image could not be processed');
    }
  }
}
