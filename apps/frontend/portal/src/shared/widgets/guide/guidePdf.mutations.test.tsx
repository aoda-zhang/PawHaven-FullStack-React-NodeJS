import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadGuidePdf } from './guidePdf.api';
import { useDownloadGuidePdf } from './guidePdf.mutations';

vi.mock('./guidePdf.api', () => ({
  downloadGuidePdf: vi.fn(),
}));

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

describe('guidePdf mutations', () => {
  beforeEach(() => {
    vi.mocked(downloadGuidePdf).mockReset();
  });

  it('uses the selected slug in the mutation key and requests that PDF', async () => {
    const pdf = new Blob(['pdf']);
    const queryClient = new QueryClient();
    vi.mocked(downloadGuidePdf).mockResolvedValue(pdf);

    const { result } = renderHook(() => useDownloadGuidePdf('firstAid'), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(result.current.mutateAsync()).resolves.toBe(pdf);
    });

    expect(downloadGuidePdf).toHaveBeenCalledExactlyOnceWith('firstAid');
    expect(
      queryClient.getMutationCache().find({
        mutationKey: ['guide', 'pdf', 'download', 'firstAid'],
      }),
    ).toBeDefined();
  });

  it('exposes a failed PDF request as a mutation error', async () => {
    const error = new Error('PDF generation failed');
    const queryClient = new QueryClient();
    vi.mocked(downloadGuidePdf).mockRejectedValue(error);

    const { result } = renderHook(() => useDownloadGuidePdf('kittenCare'), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toBe(error);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
