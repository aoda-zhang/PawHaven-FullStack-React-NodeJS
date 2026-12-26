import '@testing-library/jest-dom/vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadGuidePdf } from './guidePdf.api';
import {
  guidePdfPreviewQueryOptions,
  useGuidePdfPreview,
} from './guidePdf.queries';
import { guidePdfQueryKeys } from './guidePdf.queryKeys';

vi.mock('./guidePdf.api', () => ({
  downloadGuidePdf: vi.fn(),
}));

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return Wrapper;
};

describe('guide PDF preview queries', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.mocked(downloadGuidePdf).mockReset();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('includes the locale in the preview cache identity', () => {
    const options = guidePdfPreviewQueryOptions('firstAid', 'de-DE');

    expect(options.queryKey).toEqual(
      guidePdfQueryKeys.preview('firstAid', 'de-DE'),
    );
    expect(options.queryKey).toEqual([
      'guidePdf',
      'preview',
      'firstAid',
      'de-DE',
    ]);
  });

  it('keeps different locales in separate preview cache entries', () => {
    expect(guidePdfQueryKeys.preview('firstAid', 'en-US')).not.toEqual(
      guidePdfQueryKeys.preview('firstAid', 'de-DE'),
    );
  });

  it('sets the preview cache lifetime to zero', () => {
    const options = guidePdfPreviewQueryOptions('firstAid', 'en-US');

    expect(options.gcTime).toBe(0);
  });

  it('forwards TanStack Query cancellation to the PDF request', async () => {
    vi.mocked(downloadGuidePdf).mockResolvedValue(new Blob(['pdf']));

    const { result } = renderHook(
      () => useGuidePdfPreview('firstAid', 'en-US', true),
      { wrapper: createWrapper(queryClient) },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(downloadGuidePdf).toHaveBeenCalledWith(
      'firstAid',
      expect.any(AbortSignal),
    );
  });

  it('does not request a PDF while the preview is closed', () => {
    renderHook(() => useGuidePdfPreview('firstAid', 'en-US', false), {
      wrapper: createWrapper(queryClient),
    });

    expect(downloadGuidePdf).not.toHaveBeenCalled();
  });
});
