import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { ImageNormalizer } from './imageNormalizer.js';

const normalizer = new ImageNormalizer();

type SharpInstance = ReturnType<typeof sharp>;

const encode = (
  format: 'jpeg' | 'png' | 'webp',
  image: SharpInstance,
): Promise<Buffer> => image.toFormat(format).toBuffer();

describe('ImageNormalizer', () => {
  it('re-encodes a PNG as JPEG', async () => {
    const input = await encode(
      'png',
      sharp({
        create: {
          width: 400,
          height: 300,
          channels: 3,
          background: '#3366cc',
        },
      }),
    );

    const result = await normalizer.normalize(input, 'image/png');

    expect(result.contentType).toBe('image/jpeg');
    expect(result.extension).toBe('jpg');
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.format).toBe('jpeg');
  });

  it('flattens PNG transparency onto white', async () => {
    const input = await encode(
      'png',
      sharp({
        create: {
          width: 8,
          height: 8,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      }),
    );

    const result = await normalizer.normalize(input, 'image/png');

    const { data, info } = await sharp(result.buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    data.forEach((value) => expect(value).toBeGreaterThan(240));
  });

  it('limits the long edge to 2000px without stretching the shorter edge', async () => {
    const input = await encode(
      'jpeg',
      sharp({
        create: {
          width: 3000,
          height: 1000,
          channels: 3,
          background: '#ff0000',
        },
      }),
    );

    const result = await normalizer.normalize(input, 'image/jpeg');

    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.width).toBe(2000);
    expect(metadata.height).toBe(667);
  });

  it('keeps a small image at its own size', async () => {
    const input = await encode(
      'jpeg',
      sharp({
        create: {
          width: 120,
          height: 80,
          channels: 3,
          background: '#00ff00',
        },
      }),
    );

    const result = await normalizer.normalize(input, 'image/jpeg');

    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.width).toBe(120);
    expect(metadata.height).toBe(80);
  });

  it('keeps WebP input as WebP', async () => {
    const input = await encode(
      'webp',
      sharp({
        create: {
          width: 640,
          height: 480,
          channels: 3,
          background: '#123456',
        },
      }),
    );

    const result = await normalizer.normalize(input, 'image/webp');

    expect(result.contentType).toBe('image/webp');
    expect(result.extension).toBe('webp');
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.format).toBe('webp');
  });

  it('strips EXIF metadata from the normalized output', async () => {
    const input = await encode(
      'jpeg',
      sharp({
        create: {
          width: 300,
          height: 200,
          channels: 3,
          background: '#3366cc',
        },
      }).withExif({
        IFD0: { Copyright: 'PawHaven test', Software: 'pawhaven-test' },
      }),
    );
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const result = await normalizer.normalize(input, 'image/jpeg');

    expect((await sharp(result.buffer).metadata()).exif).toBeUndefined();
  });

  it('reports undecodable bytes as a bad request', async () => {
    await expect(
      normalizer.normalize(Buffer.from('not-an-image'), 'image/jpeg'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reports a truncated image as a bad request', async () => {
    const input = await encode(
      'jpeg',
      sharp({
        create: {
          width: 400,
          height: 300,
          channels: 3,
          background: '#123456',
        },
      }),
    );
    const truncated = input.subarray(0, Math.floor(input.length / 2));

    await expect(
      normalizer.normalize(truncated, 'image/jpeg'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
