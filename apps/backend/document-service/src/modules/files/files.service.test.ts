import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { InternalJwtKind } from '@pawhaven/backend-core/types';

import type { FileStorage } from './fileStorage.js';
import { FilesService } from './files.service.js';
import type { ImageNormalizer } from './imageNormalizer.js';
import type { UploadRateLimiter } from './uploadRateLimiter.js';

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF_BYTES = Buffer.from('%PDF-1.7\n');
const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const CLAIMS = {
  aud: 'document-service',
  iat: 0,
  exp: 0,
  rid: 'trace-1',
  kind: InternalJwtKind.AUTHENTICATED,
  sub: 'user-1',
};
const GUEST_CLAIMS = {
  aud: 'document-service',
  iat: 0,
  exp: 0,
  rid: 'trace-1',
  kind: InternalJwtKind.ANONYMOUS,
};

const buildFile = (overrides: Partial<Express.Multer.File> = {}) =>
  ({
    originalname: 'whatever.png',
    buffer: PNG_BYTES,
    size: 10,
    mimetype: 'image/png',
    ...overrides,
  }) as Express.Multer.File;

const passthroughNormalize: ImageNormalizer['normalize'] = async (
  buffer,
  contentType,
) => ({
  buffer,
  contentType,
  extension: EXTENSION_BY_CONTENT_TYPE[contentType] ?? 'bin',
});

const buildService = (
  put: FileStorage['put'],
  consume = vi.fn(),
  normalize: ImageNormalizer['normalize'] = passthroughNormalize,
) =>
  new FilesService(
    { put } as FileStorage,
    {
      consume,
    } as unknown as UploadRateLimiter,
    { normalize } as unknown as ImageNormalizer,
  );

const storedFile = (key: string) => ({
  key,
  size: 10,
  contentType: 'image/png',
});

describe('FilesService', () => {
  it('throttles by user and total bytes before uploading', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('uploads/x.png'));
    const consume = vi.fn();
    const service = buildService(put, consume);

    await service.upload(
      [buildFile({ size: 5 }), buildFile({ size: 7 })],
      CLAIMS,
    );

    expect(consume).toHaveBeenCalledWith(CLAIMS.sub, 12);
  });

  it('does not apply the per-user upload limiter to guest uploads', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('report-animal/x.png'));
    const consume = vi.fn();
    const service = buildService(put, consume);

    await service.upload([buildFile()], GUEST_CLAIMS, 'miscellaneous');

    expect(consume).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^miscellaneous\/[A-Za-z0-9_-]{22}\.png$/),
      PNG_BYTES,
      'image/png',
    );
  });

  it('uploads under the default folder with a short uuid key (no original filename)', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('uploads/x.png'));
    const service = buildService(put);

    await service.upload(
      [buildFile({ originalname: '../../etc/passwd' })],
      CLAIMS,
    );

    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^uploads\/[A-Za-z0-9_-]{22}\.png$/),
      PNG_BYTES,
      'image/png',
    );
  });

  it('accepts the same file types and sizes regardless of the folder name', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('report-animal/x.webp'));
    const service = buildService(put);
    const webpBytes = Buffer.from('RIFF0000WEBP');

    await service.upload(
      [
        buildFile({
          buffer: webpBytes,
          size: 3 * 1024 * 1024,
          mimetype: 'image/webp',
        }),
      ],
      GUEST_CLAIMS,
      'report-animal',
    );

    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^report-animal\/[A-Za-z0-9_-]{22}\.webp$/),
      webpBytes,
      'image/webp',
    );
  });

  it('namespaces under a caller-provided folder', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('report-animal/x.png'));
    const service = buildService(put);

    await service.upload([buildFile()], CLAIMS, 'report-animal');

    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^report-animal\/[A-Za-z0-9_-]{22}\.png$/),
      PNG_BYTES,
      'image/png',
    );
  });

  it('sanitises a traversal folder back to the default folder', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('uploads/x.png'));
    const service = buildService(put);

    await service.upload([buildFile()], CLAIMS, '../..');

    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^uploads\/[A-Za-z0-9_-]{22}\.png$/),
      PNG_BYTES,
      'image/png',
    );
  });

  it('stores the normalized bytes, content type and key extension', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockResolvedValue(storedFile('report-animal/x.jpg'));
    const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const normalize = vi.fn<ImageNormalizer['normalize']>().mockResolvedValue({
      buffer: jpegBytes,
      contentType: 'image/jpeg',
      extension: 'jpg',
    });
    const service = buildService(put, vi.fn(), normalize);

    await service.upload([buildFile()], GUEST_CLAIMS, 'report-animal');

    expect(normalize).toHaveBeenCalledWith(PNG_BYTES, 'image/png');
    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^report-animal\/[A-Za-z0-9_-]{22}\.jpg$/),
      jpegBytes,
      'image/jpeg',
    );
  });

  it('normalizes at most two files at a time', async () => {
    const put = vi
      .fn<FileStorage['put']>()
      .mockImplementation(async (key, body, contentType) => ({
        key,
        size: body.length,
        contentType,
      }));
    let active = 0;
    let peak = 0;
    const normalize = vi
      .fn<ImageNormalizer['normalize']>()
      .mockImplementation(async (buffer, contentType) => {
        active += 1;
        peak = Math.max(peak, active);
        await Promise.resolve();
        active -= 1;
        return {
          buffer,
          contentType,
          extension: EXTENSION_BY_CONTENT_TYPE[contentType] ?? 'bin',
        };
      });
    const service = buildService(put, vi.fn(), normalize);

    const files = Array.from({ length: 5 }, (_, index) =>
      buildFile({ buffer: Buffer.concat([PNG_BYTES, Buffer.from([index])]) }),
    );

    await service.upload(files, GUEST_CLAIMS, 'report-animal');

    expect(peak).toBe(2);
    expect(put).toHaveBeenCalledTimes(5);
  });

  it('rejects an image the normalizer cannot decode without storing it', async () => {
    const put = vi.fn<FileStorage['put']>();
    const normalize = vi
      .fn<ImageNormalizer['normalize']>()
      .mockRejectedValue(
        new BadRequestException('Image could not be processed'),
      );
    const service = buildService(put, vi.fn(), normalize);

    await expect(service.upload([buildFile()], CLAIMS)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects a file whose declared mime does not match its bytes', async () => {
    const put = vi.fn<FileStorage['put']>();
    const service = buildService(put);

    await expect(
      service.upload([buildFile({ mimetype: 'image/jpeg' })], CLAIMS),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects unknown content', async () => {
    const put = vi.fn<FileStorage['put']>();
    const service = buildService(put);

    await expect(
      service.upload(
        [buildFile({ buffer: Buffer.from('not-an-image') })],
        CLAIMS,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects a PDF because only images are allowed', async () => {
    const put = vi.fn<FileStorage['put']>();
    const service = buildService(put);

    await expect(
      service.upload(
        [
          buildFile({
            originalname: 'a.pdf',
            buffer: PDF_BYTES,
            mimetype: 'application/pdf',
          }),
        ],
        CLAIMS,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(put).not.toHaveBeenCalled();
  });
});
