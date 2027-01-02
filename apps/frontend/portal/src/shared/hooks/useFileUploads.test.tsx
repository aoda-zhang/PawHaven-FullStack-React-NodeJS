import '@testing-library/jest-dom/vitest';

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFileUploads } from './useFileUploads';

import { uploadFiles } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  uploadFiles: vi.fn(),
}));

const createFile = () =>
  new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });

describe('useFileUploads', () => {
  beforeEach(() => {
    vi.mocked(uploadFiles).mockReset();
  });

  it('deduplicates concurrent uploads of the same File object', async () => {
    let resolveUpload:
      | ((value: {
          files: Array<{ key: string; size: number; contentType: string }>;
        }) => void)
      | undefined;
    vi.mocked(uploadFiles).mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve;
      }),
    );
    const file = createFile();
    const { result } = renderHook(() =>
      useFileUploads({
        endpoint: '/document/files',
        folder: 'report-animal',
        onError: vi.fn(),
      }),
    );
    let first: Promise<string> | undefined;
    let second: Promise<string> | undefined;

    act(() => {
      first = result.current.ensureUploaded(file);
      second = result.current.ensureUploaded(file);
    });

    expect(first).toBe(second);
    expect(uploadFiles).toHaveBeenCalledOnce();
    expect(uploadFiles).toHaveBeenCalledWith([file], {
      endpoint: '/document/files',
      folder: 'report-animal',
    });

    resolveUpload?.({
      files: [
        { key: 'report-animal/photo.jpg', size: 5, contentType: 'image/jpeg' },
      ],
    });
    await expect(first).resolves.toBe('report-animal/photo.jpg');
  });

  it('allows a failed upload to be retried with the same file', async () => {
    vi.mocked(uploadFiles)
      .mockRejectedValueOnce(new Error('temporary upload failure'))
      .mockResolvedValueOnce({
        files: [
          {
            key: 'report-animal/retried.jpg',
            size: 5,
            contentType: 'image/jpeg',
          },
        ],
      });

    const file = createFile();
    const { result } = renderHook(() =>
      useFileUploads({
        endpoint: '/document/files',
        folder: 'report-animal',
        onError: vi.fn(),
      }),
    );

    await expect(result.current.ensureUploaded(file)).rejects.toThrow(
      'temporary upload failure',
    );
    await expect(result.current.ensureUploaded(file)).resolves.toBe(
      'report-animal/retried.jpg',
    );
    expect(uploadFiles).toHaveBeenCalledTimes(2);
  });

  it('tracks active uploads and reports a failed background upload', async () => {
    const onError = vi.fn();
    vi.mocked(uploadFiles).mockRejectedValueOnce(new Error('upload failed'));
    const { result } = renderHook(() =>
      useFileUploads({
        endpoint: '/document/files',
        folder: 'report-animal',
        onError,
      }),
    );

    act(() => {
      result.current.startUploads([createFile()]);
    });

    await waitFor(() => {
      expect(result.current.uploadingCount).toBe(0);
      expect(onError).toHaveBeenCalledOnce();
    });
  });
});
