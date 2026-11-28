// @vitest-environment jsdom
import imageCompression from 'browser-image-compression';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { compressImage, ImageCompressionError } from './compressImage';

vi.mock('browser-image-compression', () => ({ default: vi.fn() }));

const compressionMock = vi.mocked(imageCompression);

const buildFile = (name = 'photo.jpg', type = 'image/jpeg') =>
  new File([new Uint8Array([1, 2, 3])], name, { type });

const MB = 1024 * 1024;

beforeEach(() => {
  compressionMock.mockReset();
  compressionMock.mockImplementation(
    async (file, options) =>
      new File([file], file.name, { type: options?.fileType ?? file.type }),
  );
});

describe('compressImage', () => {
  it('compresses with the shared defaults', async () => {
    const file = buildFile();

    await compressImage(file);

    expect(compressionMock).toHaveBeenCalledWith(file, {
      maxWidthOrHeight: 2000,
      initialQuality: 0.8,
      maxSizeMB: 1,
      useWebWorker: false,
      maxIteration: 10,
      fileType: 'image/jpeg',
    });
  });

  it('keeps PNG transparency by encoding to WebP', async () => {
    const file = buildFile('transparent.png', 'image/png');

    const result = await compressImage(file);

    expect(compressionMock).toHaveBeenCalledWith(
      file,
      expect.objectContaining({ fileType: 'image/webp' }),
    );
    expect(result.name).toBe('transparent.webp');
    expect(result.type).toBe('image/webp');
  });

  it('keeps JPEG input as JPEG', async () => {
    const result = await compressImage(buildFile('holiday.jpg', 'image/jpeg'));

    expect(compressionMock).toHaveBeenCalledWith(
      expect.any(File),
      expect.objectContaining({ fileType: 'image/jpeg' }),
    );
    expect(result.name).toBe('holiday.jpg');
    expect(result.type).toBe('image/jpeg');
  });

  it('returns a new file sized from the compressed bytes', async () => {
    const source = buildFile('photo.jpg', 'image/jpeg');

    const result = await compressImage(source);

    expect(result).not.toBe(source);
    expect(result.name).toBe('photo.jpg');
    expect(result.size).toBe(source.size);
  });

  it('passes caller overrides through to the compressor', async () => {
    await compressImage(buildFile(), {
      maxEdge: 1600,
      quality: 0.6,
      maxBytes: 2 * MB,
      outputType: 'image/webp',
    });

    expect(compressionMock).toHaveBeenCalledWith(
      expect.any(File),
      expect.objectContaining({
        maxWidthOrHeight: 1600,
        initialQuality: 0.6,
        maxSizeMB: 2,
        fileType: 'image/webp',
      }),
    );
  });

  it('raises a recognizable error when the browser cannot compress the image', async () => {
    compressionMock.mockRejectedValue(new Error('canvas is unavailable'));

    await expect(compressImage(buildFile())).rejects.toBeInstanceOf(
      ImageCompressionError,
    );
  });
});
