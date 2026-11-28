import imageCompression from 'browser-image-compression';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  checkIncoming,
  firstProblem,
  processFiles,
  acceptedFiles,
} from './fileProcessing';

vi.mock('browser-image-compression', () => ({ default: vi.fn() }));

const compressionMock = vi.mocked(imageCompression);
const MB = 1024 * 1024;

const buildFile = (name: string, size = 10, type = 'image/jpeg') =>
  new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  compressionMock.mockReset();
  compressionMock.mockImplementation(async (file) => file);
});

describe('checkIncoming', () => {
  it('rejects a file type outside the accepted set', () => {
    const [result] = checkIncoming([buildFile('a.txt', 10, 'text/plain')], {
      acceptedTypes: ['image/jpeg'],
    });

    expect(result.problem).toBe('format');
  });

  it('rejects a file above the original cap before any compression runs', () => {
    const results = checkIncoming(
      [buildFile('small.jpg'), buildFile('huge.jpg', 21 * MB)],
      { acceptedTypes: ['image/jpeg'], maxOriginalSizeBytes: 20 * MB },
    );

    expect(results.map((result) => result.problem)).toEqual([null, 'original']);
  });

  it('accepts exactly the 20 MB cap and rejects one byte more', () => {
    const results = checkIncoming(
      [
        buildFile('at-cap.jpg', 20 * MB),
        buildFile('over-cap.jpg', 20 * MB + 1),
      ],
      { acceptedTypes: ['image/jpeg'], maxOriginalSizeBytes: 20 * MB },
    );

    expect(results.map((result) => result.problem)).toEqual([null, 'original']);
  });
});

describe('processFiles', () => {
  it('accepts a compressed file that lands under the post-compression cap', async () => {
    compressionMock.mockResolvedValue(buildFile('small.jpg', 100));

    const results = await processFiles([buildFile('large.jpg', 4 * MB)], {
      compress: {},
      maxSizeBytes: 2 * MB,
    });

    expect(results.map((result) => result.problem)).toEqual([null]);
    expect(compressionMock).toHaveBeenCalledOnce();
  });

  it('rejects a file that stays above the post-compression cap', async () => {
    compressionMock.mockResolvedValue(buildFile('large.jpg', 3 * MB));

    const results = await processFiles([buildFile('large.jpg', 4 * MB)], {
      compress: {},
      maxSizeBytes: 2 * MB,
    });

    expect(results.map((result) => result.problem)).toEqual(['size']);
  });

  it('maps a compression failure to the compression problem and keeps the original', async () => {
    const file = buildFile('broken.jpg');
    compressionMock.mockRejectedValue(new Error('decode failed'));

    const [result] = await processFiles([file], {
      compress: {},
      maxSizeBytes: 2 * MB,
    });

    expect(result.problem).toBe('compression');
    expect(result.file).toBe(file);
  });

  it('applies the post-compression cap without compressing when compression is off', async () => {
    const results = await processFiles(
      [buildFile('small.jpg', 10), buildFile('large.jpg', 6 * MB)],
      { compress: false, maxSizeBytes: 2 * MB },
    );

    expect(results.map((result) => result.problem)).toEqual([null, 'size']);
    expect(compressionMock).not.toHaveBeenCalled();
  });

  it('compresses at most two files at a time', async () => {
    let active = 0;
    let peak = 0;
    compressionMock.mockImplementation(async (file) => {
      active += 1;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active -= 1;
      return file;
    });

    const files = Array.from({ length: 5 }, (_, index) =>
      buildFile(`photo-${index}.jpg`),
    );

    const results = await processFiles(files, {
      compress: {},
      maxSizeBytes: 2 * MB,
    });

    expect(peak).toBe(2);
    expect(results).toHaveLength(5);
  });

  it('surfaces the first problem and keeps the accepted files', async () => {
    compressionMock.mockImplementation(async (file) =>
      file.name === 'a.jpg'
        ? buildFile('a.jpg', 3 * MB)
        : buildFile(file.name, 10),
    );

    const results = await processFiles(
      [
        buildFile('a.jpg', 3 * MB),
        buildFile('b.jpg', 10),
        buildFile('c.jpg', 10),
      ],
      { compress: {}, maxSizeBytes: 2 * MB },
    );

    expect(firstProblem(results)).toBe('size');
    expect(acceptedFiles(results).map((file) => file.name)).toEqual([
      'b.jpg',
      'c.jpg',
    ]);
  });
});
