import '@testing-library/jest-dom/vitest';

import { getLocale } from '@pawhaven/frontend-core';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GuidePdfPreviewDialog } from './GuidePdfPreviewDialog';

const { useGuidePdfPreviewMock } = vi.hoisted(() => ({
  useGuidePdfPreviewMock: vi.fn(),
}));

vi.mock('../api/guidePdf.queries', () => ({
  useGuidePdfPreview: useGuidePdfPreviewMock,
}));

vi.mock('@pawhaven/frontend-core', () => ({
  getLocale: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@pawhaven/ui', () => ({
  Dialog: ({
    children,
    footer,
  }: {
    children: ReactNode;
    footer?: ReactNode;
  }) => (
    <div data-testid="dialog">
      {children}
      {footer}
    </div>
  ),
  FileDownloadButton: ({ children }: { children: ReactNode }) => (
    <button type="button">{children}</button>
  ),
  showToast: vi.fn(),
}));

vi.mock('react-pdf', async () => {
  const React = await import('react');
  return {
    Document: ({
      children,
      onLoadSuccess,
    }: {
      children: ReactNode;
      onLoadSuccess?: (result: { numPages: number }) => void;
    }) => {
      const called = React.useRef(false);
      React.useEffect(() => {
        if (!called.current) {
          called.current = true;
          onLoadSuccess?.({ numPages: 1 });
        }
      }, [onLoadSuccess]);
      return <div data-testid="pdf-document">{children}</div>;
    },
    Page: ({
      width,
      loading,
      error,
    }: {
      width: number;
      loading?: ReactNode;
      error?: ReactNode;
    }) => (
      <div data-testid="pdf-page" data-width={width}>
        {loading}
        {error}
      </div>
    ),
    pdfjs: { GlobalWorkerOptions: { workerSrc: '' } },
  };
});

let resizeCallback: ResizeObserverCallback | undefined;

class ResizeObserverMock {
  private callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    resizeCallback = callback;
  }

  observe = (target: Element) => {
    this.callback(
      [
        {
          target,
          contentRect: { width: 560 } as DOMRectReadOnly,
        } as ResizeObserverEntry,
      ],
      this as unknown as ResizeObserver,
    );
  };

  disconnect() {
    this.callback = () => undefined;
    resizeCallback = undefined;
  }

  unobserve() {
    this.callback = () => undefined;
    resizeCallback = undefined;
  }
}

describe('GuidePdfPreviewDialog', () => {
  beforeEach(() => {
    vi.mocked(getLocale).mockReturnValue('de-DE');
    useGuidePdfPreviewMock.mockReset();
    useGuidePdfPreviewMock.mockReturnValue({
      data: new Blob(['pdf']),
      isPending: false,
      isError: false,
    });
    resizeCallback = undefined;
    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  });

  it('uses the active locale and fits PDF pages to the observed container width', async () => {
    render(
      <GuidePdfPreviewDialog
        open
        onOpenChange={vi.fn()}
        template="firstAid"
        title="First aid"
        fileName="first-aid.pdf"
      />,
    );

    expect(useGuidePdfPreviewMock).toHaveBeenCalledWith(
      'firstAid',
      'de-DE',
      true,
    );

    await waitFor(() =>
      expect(screen.getByTestId('pdf-page')).toHaveAttribute(
        'data-width',
        '560',
      ),
    );
  });

  it('updates the page width when the dialog container resizes', async () => {
    render(
      <GuidePdfPreviewDialog
        open
        onOpenChange={vi.fn()}
        template="firstAid"
        title="First aid"
        fileName="first-aid.pdf"
      />,
    );

    await waitFor(() =>
      expect(screen.getByTestId('pdf-page')).toBeInTheDocument(),
    );

    const pageContainer = screen.getByTestId('pdf-page').parentElement;
    expect(pageContainer).not.toBeNull();

    act(() => {
      resizeCallback?.(
        [
          {
            target: pageContainer as Element,
            contentRect: { width: 420 } as DOMRectReadOnly,
          } as ResizeObserverEntry,
        ],
        {} as ResizeObserver,
      );
    });

    await waitFor(() =>
      expect(screen.getByTestId('pdf-page')).toHaveAttribute(
        'data-width',
        '420',
      ),
    );
  });
});
