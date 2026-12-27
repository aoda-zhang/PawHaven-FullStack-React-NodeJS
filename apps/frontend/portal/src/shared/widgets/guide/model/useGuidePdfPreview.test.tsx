import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { showToast } from '@pawhaven/ui';

import { useDownloadGuidePdf } from '../api/guidePdf.mutations';

import { showGuidePdfPreview } from './guidePdf';
import { useGuidePdfPreview } from './useGuidePdfPreview';

vi.mock('@pawhaven/ui', () => ({
  showToast: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../api/guidePdf.mutations', () => ({
  useDownloadGuidePdf: vi.fn(),
}));

vi.mock('./guidePdf', () => ({
  showGuidePdfPreview: vi.fn(),
}));

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

describe('useGuidePdfPreview', () => {
  const mutate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useDownloadGuidePdf).mockReturnValue({
      mutate,
      isPending: false,
    } as unknown as ReturnType<typeof useDownloadGuidePdf>);
  });

  it('requests the selected guide and opens the PDF after a successful response', () => {
    const pdf = new Blob(['pdf']);
    vi.mocked(showGuidePdfPreview).mockReturnValue(true);
    mutate.mockImplementation((_variables, callbacks) => {
      callbacks.onSuccess(pdf);
    });

    const { result, rerender } = renderHook(() => useGuidePdfPreview('firstAid'), {
      wrapper: createWrapper(new QueryClient()),
    });
    rerender();

    act(() => {
      result.current.viewGuide();
    });

    expect(useDownloadGuidePdf).toHaveBeenCalledTimes(2);
    expect(useDownloadGuidePdf).toHaveBeenNthCalledWith(1, 'firstAid');
    expect(useDownloadGuidePdf).toHaveBeenNthCalledWith(2, 'firstAid');
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(showGuidePdfPreview).toHaveBeenCalledExactlyOnceWith(pdf);
  });

  it('shows an error toast when the browser blocks opening the PDF tab', () => {
    const pdf = new Blob(['pdf']);
    vi.mocked(showGuidePdfPreview).mockReturnValue(false);
    mutate.mockImplementation((_variables, callbacks) => {
      callbacks.onSuccess(pdf);
    });

    const { result, rerender } = renderHook(() => useGuidePdfPreview('kittenCare'), {
      wrapper: createWrapper(new QueryClient()),
    });
    rerender();

    act(() => {
      result.current.viewGuide();
    });

    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      message: 'rescueGuide.download_failed',
    });
  });

  it('returns the mutation pending state', () => {
    vi.mocked(useDownloadGuidePdf).mockReturnValue({
      mutate,
      isPending: true,
    } as unknown as ReturnType<typeof useDownloadGuidePdf>);

    const { result, rerender } = renderHook(() => useGuidePdfPreview('injuryResponse'), {
      wrapper: createWrapper(new QueryClient()),
    });
    rerender();

    expect(result.current.isPending).toBe(true);
  });
});
