import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Heart } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GuideDownloadCard } from '../components/GuideDownloadCard';
import type { RescueGuideDownloadItem } from '../types';

const { downloadGuidePdfMock, showToastMock } = vi.hoisted(() => ({
  downloadGuidePdfMock: vi.fn(),
  showToastMock: vi.fn(),
}));

vi.mock('@/modules/guide/api/guidePdf.api', () => ({
  downloadGuidePdf: downloadGuidePdfMock,
}));

vi.mock('@/modules/guide', () => ({
  GuidePdfPreviewDialog: ({
    template,
    onOpenChange,
  }: {
    template: string;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="guide-preview" data-template={template}>
      <button type="button" onClick={() => onOpenChange(false)}>
        close-preview
      </button>
    </div>
  ),
}));

vi.mock('@pawhaven/ui', () => ({
  Button: ({
    children,
    className,
    disabled,
    onClick,
    type,
  }: ComponentProps<'button'> & { variant?: string }) => (
    <button
      className={className}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      {children}
    </button>
  ),
  FileDownloadButton: ({
    children,
    fileFetchRequest,
    onError,
  }: {
    children: ReactNode;
    fileFetchRequest: () => Promise<Blob>;
    onError: () => void;
  }) => (
    <button
      type="button"
      onClick={async () => {
        try {
          await fileFetchRequest();
        } catch {
          onError();
        }
      }}
    >
      {children}
    </button>
  ),
  showToast: showToastMock,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const item: RescueGuideDownloadItem = {
  slug: 'firstAid',
  fileName: 'first-aid.pdf',
  icon: Heart,
  titleKey: 'rescueGuide.first_aid_title',
  descriptionKey: 'rescueGuide.first_aid_description',
};

describe('GuideDownloadCard', () => {
  beforeEach(() => {
    downloadGuidePdfMock.mockReset();
    showToastMock.mockReset();
  });

  it('opens a preview for the selected guide', async () => {
    render(<GuideDownloadCard item={item} />);

    fireEvent.click(screen.getByRole('button', { name: 'rescueGuide.view' }));

    expect(await screen.findByTestId('guide-preview')).toHaveAttribute(
      'data-template',
      'firstAid',
    );
  });

  it('downloads the selected guide PDF', async () => {
    downloadGuidePdfMock.mockResolvedValue(new Blob(['pdf']));
    render(<GuideDownloadCard item={item} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'rescueGuide.download' }),
    );

    await waitFor(() =>
      expect(downloadGuidePdfMock).toHaveBeenCalledWith('firstAid'),
    );
  });

  it('shows an error toast when the PDF download fails', async () => {
    downloadGuidePdfMock.mockRejectedValue(new Error('download failed'));
    render(<GuideDownloadCard item={item} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'rescueGuide.download' }),
    );

    await waitFor(() =>
      expect(showToastMock).toHaveBeenCalledWith({
        type: 'error',
        message: 'rescueGuide.download_failed',
      }),
    );
  });
});
