import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BookOpen } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GuideDownloadCard } from '../components/GuideDownloadCard';
import type { RescueGuideDownloadItem } from '../types';

import { useDownloadGuidePdf } from '@/shared/features/guide/guidePdf.mutations';
import { useGuidePdfPreview } from '@/shared/features/guide/useGuidePdfPreview';

vi.mock('@pawhaven/ui', async () => {
  const actual =
    await vi.importActual<typeof import('@pawhaven/ui')>('@pawhaven/ui');
  return {
    ...actual,
    Button: ({ children, ...props }: React.ComponentProps<'button'>) => (
      <button {...props}>{children}</button>
    ),
    FileDownloadButton: ({
      children,
      fileFetchRequest,
      onError,
    }: {
      children: React.ReactNode;
      fileFetchRequest: () => Promise<unknown>;
      onError: () => void;
    }) => (
      <button
        type="button"
        onClick={() => {
          return fileFetchRequest().catch(onError);
        }}
      >
        {children}
      </button>
    ),
    Loading: ({
      type,
      className,
    }: {
      type?: 'global' | 'local';
      className?: string;
    }) => (
      <span
        data-testid="card-loading"
        data-type={type}
        data-class-name={className}
      />
    ),
    showToast: vi.fn(),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/features/guide/guidePdf.mutations', () => ({
  useDownloadGuidePdf: vi.fn(),
}));

vi.mock('@/shared/features/guide/useGuidePdfPreview', () => ({
  useGuidePdfPreview: vi.fn(),
}));

const item: RescueGuideDownloadItem = {
  slug: 'firstAid',
  fileName: 'PawHaven-First-Aid-Reference',
  icon: BookOpen,
  titleKey: 'rescueGuide.documents.firstAid.title',
  descriptionKey: 'rescueGuide.documents.firstAid.description',
};

describe('GuideDownloadCard', () => {
  const viewGuide = vi.fn();
  const mutateAsync = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue(undefined);
    vi.mocked(useGuidePdfPreview).mockReturnValue({
      isPending: false,
      viewGuide,
    } as unknown as ReturnType<typeof useGuidePdfPreview>);
    vi.mocked(useDownloadGuidePdf).mockReturnValue({
      mutateAsync,
    } as unknown as ReturnType<typeof useDownloadGuidePdf>);
  });

  it('renders the guide actions and invokes the selected action', () => {
    const { rerender } = render(<GuideDownloadCard item={item} />);
    rerender(<GuideDownloadCard item={item} />);

    expect(screen.getByText(item.titleKey)).toBeInTheDocument();
    expect(screen.getByText(item.descriptionKey)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /rescueGuide.view/ }));
    expect(viewGuide).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: /rescueGuide.download/ }),
    );
    expect(mutateAsync).toHaveBeenCalledTimes(1);
  });

  it('shows a local card loading indicator instead of the view action while preview is pending', () => {
    vi.mocked(useGuidePdfPreview).mockReturnValue({
      isPending: true,
      viewGuide,
    } as unknown as ReturnType<typeof useGuidePdfPreview>);

    const { rerender } = render(<GuideDownloadCard item={item} />);
    rerender(<GuideDownloadCard item={item} />);

    expect(screen.getByTestId('card-loading')).toHaveAttribute(
      'data-type',
      'local',
    );
    expect(screen.getByTestId('card-loading')).toHaveAttribute(
      'data-class-name',
      'size-8',
    );
    expect(
      screen.queryByRole('button', { name: /rescueGuide.view/ }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /rescueGuide.download/ }),
    ).toBeInTheDocument();
  });

  it('shows an error toast when the direct download fails', async () => {
    const { showToast } = await import('@pawhaven/ui');
    mutateAsync.mockRejectedValue(new Error('download failed'));

    const { rerender } = render(<GuideDownloadCard item={item} />);
    rerender(<GuideDownloadCard item={item} />);
    fireEvent.click(
      screen.getByRole('button', { name: /rescueGuide.download/ }),
    );

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'rescueGuide.download_failed',
      });
    });
  });
});
