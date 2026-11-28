import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { createStorageKey, resolveContentType } from './uploadPolicy.js';

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
]);
const PDF_BYTES = Buffer.from('%PDF-1.7\n');

const buildFile = (overrides: Partial<Express.Multer.File> = {}) =>
  ({
    originalname: 'photo.png',
    buffer: PNG_BYTES,
    size: 10,
    mimetype: 'image/png',
    ...overrides,
  }) as Express.Multer.File;

const SHORT_UUID = '[A-Za-z0-9_-]{22}';

describe('resolveContentType', () => {
  it.each([
    ['image/jpeg', JPEG_BYTES],
    ['image/png', PNG_BYTES],
    ['image/webp', WEBP_BYTES],
  ])(
    'accepts %s when the bytes match the declared type',
    (mimetype, buffer) => {
      expect(resolveContentType(buildFile({ mimetype, buffer }))).toBe(
        mimetype,
      );
    },
  );

  it('rejects a declared type that does not match the bytes', () => {
    expect(() =>
      resolveContentType(buildFile({ mimetype: 'image/jpeg' })),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown bytes', () => {
    expect(() =>
      resolveContentType(
        buildFile({
          buffer: Buffer.from('not-an-image'),
          mimetype: 'image/jpeg',
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects PDF bytes', () => {
    expect(() =>
      resolveContentType(
        buildFile({ buffer: PDF_BYTES, mimetype: 'application/pdf' }),
      ),
    ).toThrow(BadRequestException);
  });
});

describe('createStorageKey', () => {
  it('falls back to the uploads folder when none is given', () => {
    expect(createStorageKey(undefined, 'jpg')).toMatch(
      new RegExp(`^uploads/${SHORT_UUID}\\.jpg$`),
    );
  });

  it('falls back to the uploads folder when the folder is empty', () => {
    expect(createStorageKey('', 'jpg')).toMatch(
      new RegExp(`^uploads/${SHORT_UUID}\\.jpg$`),
    );
  });

  it('falls back to the uploads folder for a traversal folder', () => {
    expect(createStorageKey('../..', 'webp')).toMatch(
      new RegExp(`^uploads/${SHORT_UUID}\\.webp$`),
    );
  });

  it('sanitises every path segment but keeps the separators', () => {
    expect(createStorageKey(' report animal//sub!dir ', 'jpg')).toMatch(
      new RegExp(`^report-animal/sub-dir/${SHORT_UUID}\\.jpg$`),
    );
  });

  it('keeps nested folder segments in order', () => {
    expect(createStorageKey('a/b/c', 'jpg')).toMatch(
      new RegExp(`^a/b/c/${SHORT_UUID}\\.jpg$`),
    );
  });

  it('uses only the folder, a short uuid and the extension', () => {
    const key = createStorageKey('report-animal', 'jpg');

    expect(key.split('/')).toHaveLength(2);
    expect(key).toMatch(new RegExp(`^report-animal/${SHORT_UUID}\\.jpg$`));
  });

  it('drops dot segments and falls back to uploads for a folder of only dots', () => {
    expect(createStorageKey('a/./b', 'jpg')).toMatch(
      new RegExp(`^a/b/${SHORT_UUID}\\.jpg$`),
    );
    expect(createStorageKey('.', 'jpg')).toMatch(
      new RegExp(`^uploads/${SHORT_UUID}\\.jpg$`),
    );
  });

  it('generates a distinct key per call', () => {
    expect(createStorageKey('a', 'jpg')).not.toBe(createStorageKey('a', 'jpg'));
  });
});
