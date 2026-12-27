// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as guideWidget from '../index';

describe('guide widget public API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('exposes the supported API and model functions from its public entry point', () => {
    expect(guideWidget.useDownloadGuidePdf).toBeTypeOf('function');
    expect(guideWidget.showGuidePdfPreview).toBeTypeOf('function');
    expect(guideWidget.useGuidePdfPreview).toBeTypeOf('function');
  });

  it('opens the generated PDF in a new tab and revokes its URL when the tab closes', () => {
    const pdf = new Blob(['pdf'], { type: 'application/pdf' });
    const pdfUrl = 'blob:http://localhost/generated-pdf';
    const revokeObjectURL = vi.fn();
    const previewWindow = {
      opener: window,
      addEventListener: vi.fn(),
    };

    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => pdfUrl),
      revokeObjectURL,
    });
    const open = vi.spyOn(window, 'open').mockReturnValue(
      previewWindow as unknown as Window,
    );

    expect(guideWidget.showGuidePdfPreview(pdf)).toBe(true);
    expect(URL.createObjectURL).toHaveBeenCalledExactlyOnceWith(pdf);
    expect(open).toHaveBeenCalledExactlyOnceWith(pdfUrl, '_blank');
    expect(previewWindow.opener).toBeNull();
    expect(previewWindow.addEventListener).toHaveBeenCalledWith(
      'pagehide',
      expect.any(Function),
      { once: true },
    );

    const onPageHide = previewWindow.addEventListener.mock.calls[0][1] as () => void;
    onPageHide();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(pdfUrl);
  });

  it('revokes the generated URL and returns false when the browser blocks the new tab', () => {
    const pdf = new Blob(['pdf']);
    const pdfUrl = 'blob:http://localhost/blocked-pdf';
    const revokeObjectURL = vi.fn();

    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => pdfUrl),
      revokeObjectURL,
    });
    vi.spyOn(window, 'open').mockReturnValue(null);

    expect(guideWidget.showGuidePdfPreview(pdf)).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(pdfUrl);
  });
});
