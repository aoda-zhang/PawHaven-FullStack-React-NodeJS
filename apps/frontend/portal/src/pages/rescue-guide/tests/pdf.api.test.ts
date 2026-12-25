// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadPdf, previewPdf } from '../api/pdf.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    postBlob: vi.fn(),
  },
}));

const mockedPostBlob = vi.mocked(apiClient.postBlob);

/**
 * The request now goes through core-service rather than straight to
 * document-service, so the browser has a single upstream and the request gains
 * a gateway -> core-service -> document-service trace.
 */
const downloadEndpoint = '/core/guide/pdf';

describe('pdf api', () => {
  beforeEach(() => {
    mockedPostBlob.mockReset();
  });

  it('posts the template to /core/guide/pdf and returns a blob', async () => {
    const blob = new Blob(['pdf']);
    mockedPostBlob.mockResolvedValue(blob);

    const result = await downloadPdf('rescueGuide');

    expect(mockedPostBlob).toHaveBeenCalledTimes(1);
    expect(mockedPostBlob).toHaveBeenCalledWith(downloadEndpoint, {
      template: 'rescueGuide',
    });
    expect(result).toBe(blob);
  });

  it('no longer sends the locale in the body, since it travels as a header', async () => {
    mockedPostBlob.mockResolvedValue(new Blob(['pdf']));

    await downloadPdf('firstAid');

    const [, body] = mockedPostBlob.mock.calls[0];
    expect(body).not.toHaveProperty('locale');
    expect(body).not.toHaveProperty('data');
  });

  it('opens the generated PDF in a new tab', async () => {
    const replace = vi.fn();
    const previewTab = {
      opener: window,
      location: { replace },
      close: vi.fn(),
    } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockReturnValue(previewTab);
    const createObjectURL = vi.fn(() => 'blob:pdf-preview');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    });
    const blob = new Blob(['pdf'], { type: 'application/pdf' });
    mockedPostBlob.mockResolvedValue(blob);

    await previewPdf('kittenCare');

    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(previewTab.opener).toBeNull();
    expect(mockedPostBlob).toHaveBeenCalledWith(downloadEndpoint, {
      template: 'kittenCare',
    });
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(replace).toHaveBeenCalledWith('blob:pdf-preview');
  });

  it('does not request a PDF when the browser blocks the preview tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);

    await expect(previewPdf('firstAid')).rejects.toThrow(
      'The PDF preview tab was blocked by the browser.',
    );

    expect(mockedPostBlob).not.toHaveBeenCalled();
  });

  it('closes the preview tab when PDF generation fails', async () => {
    const previewTab = {
      opener: window,
      location: { replace: vi.fn() },
      close: vi.fn(),
    } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(previewTab);
    mockedPostBlob.mockRejectedValue(new Error('request failed'));

    await expect(previewPdf('rescueGuide')).rejects.toThrow('request failed');

    expect(previewTab.close).toHaveBeenCalledOnce();
  });
});
