import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RelevantGuides } from '../components/RelevantGuides';

import { useGuidePdfPreview } from '@/shared/widgets/guide/useGuidePdfPreview';

vi.mock('@pawhaven/ui', async () => {
  const actual = await vi.importActual<typeof import('@pawhaven/ui')>('@pawhaven/ui');
  return {
    ...actual,
    Button: ({ children, ...props }: React.ComponentProps<'button'>) => (
      <button {...props}>{children}</button>
    ),
    Loading: ({ className }: { className?: string }) => (
      <span data-testid="detail-card-loading" data-class-name={className} />
    ),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/widgets/guide/useGuidePdfPreview', () => ({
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
    expect(screen.getByText('rescueDetail.relevant_guides')).toBeInTheDocument();

    guideButtons.forEach((button) => fireEvent.click(button));

    expect(viewGuide).toHaveBeenCalledTimes(3);
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(1, 'injuryResponse');
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(2, 'kittenCare');
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(3, 'firstAid');
  });

  it('disables the guide button and shows the UI package loading component while loading', () => {
    vi.mocked(useGuidePdfPreview).mockImplementation((slug) => ({
      isPending: slug === 'firstAid',
      viewGuide,
    }) as unknown as ReturnType<typeof useGuidePdfPreview>);

    const { rerender } = render(<RelevantGuides />);
    rerender(<RelevantGuides />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[2]).toBeDisabled();
    expect(buttons[2].querySelector('[data-testid="detail-card-loading"]')).not.toBeNull();
    expect(screen.getByTestId('detail-card-loading')).toHaveAttribute(
      'data-class-name',
      expect.stringContaining('[&>div]:size-5'),
    );
    expect(buttons[0]).toBeEnabled();
    expect(buttons[1]).toBeEnabled();
  });
});
