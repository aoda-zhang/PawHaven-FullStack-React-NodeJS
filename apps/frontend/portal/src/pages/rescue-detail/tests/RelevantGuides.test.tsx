import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RelevantGuides } from '../components/RelevantGuides';

import { useGuidePdfPreview } from '@/shared/features/guide/useGuidePdfPreview';

vi.mock('@pawhaven/ui', async () => {
  const actual =
    await vi.importActual<typeof import('@pawhaven/ui')>('@pawhaven/ui');
  return {
    ...actual,
    Button: ({ children, ...props }: React.ComponentProps<'button'>) => (
      <button {...props}>{children}</button>
    ),
    Loading: ({
      type,
      className,
    }: {
      type?: 'global' | 'local';
      className?: string;
    }) => (
      <span
        data-testid="detail-card-loading"
        data-type={type}
        data-class-name={className}
      />
    ),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/features/guide/useGuidePdfPreview', () => ({
  useGuidePdfPreview: vi.fn(),
}));

describe('RelevantGuides', () => {
  const viewGuide = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGuidePdfPreview).mockReturnValue({
      isPending: false,
      viewGuide,
    } as unknown as ReturnType<typeof useGuidePdfPreview>);
  });

  it('renders each relevant guide and opens the selected guide on click', () => {
    const { rerender } = render(<RelevantGuides />);
    rerender(<RelevantGuides />);

    const guideButtons = screen.getAllByRole('button');
    expect(guideButtons).toHaveLength(3);
    expect(
      screen.getByText('rescueDetail.relevant_guides'),
    ).toBeInTheDocument();

    guideButtons.forEach((button) => fireEvent.click(button));

    expect(viewGuide).toHaveBeenCalledTimes(3);
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(1, 'injuryResponse');
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(2, 'kittenCare');
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(3, 'firstAid');
  });

  it('disables only the guide whose preview is pending and uses local loading', () => {
    (['injuryResponse', 'kittenCare', 'firstAid'] as const).forEach(
      (pendingSlug) => {
        vi.mocked(useGuidePdfPreview).mockImplementation(
          (slug) =>
            ({
              isPending: slug === pendingSlug,
              viewGuide,
            }) as unknown as ReturnType<typeof useGuidePdfPreview>,
        );

        const { unmount } = render(<RelevantGuides />);
        const buttons = screen.getAllByRole('button');
        const pendingIndex = [
          'injuryResponse',
          'kittenCare',
          'firstAid',
        ].indexOf(pendingSlug);

        expect(buttons).toHaveLength(3);
        expect(buttons[pendingIndex]).toBeDisabled();
        expect(
          buttons.filter((button) => button.hasAttribute('disabled')),
        ).toHaveLength(1);
        expect(screen.getByTestId('detail-card-loading')).toHaveAttribute(
          'data-type',
          'local',
        );

        unmount();
      },
    );
  });
});
