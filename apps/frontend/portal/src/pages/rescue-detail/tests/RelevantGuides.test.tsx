import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RelevantGuides } from '../components/RelevantGuides';

import { useGuidePdfPreview } from '@/shared/widgets/guide';

vi.mock('@pawhaven/ui', async () => {
  const actual = await vi.importActual<typeof import('@pawhaven/ui')>('@pawhaven/ui');
  return {
    ...actual,
    Button: ({ children, ...props }: React.ComponentProps<'button'>) => (
      <button {...props}>{children}</button>
    ),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/widgets/guide', () => ({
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

    fireEvent.click(guideButtons[1]);

    expect(viewGuide).toHaveBeenCalledTimes(1);
    expect(useGuidePdfPreview).toHaveBeenNthCalledWith(2, 'kittenCare');
  });

  it('disables the guide button and shows its pending indicator while loading', () => {
    vi.mocked(useGuidePdfPreview).mockImplementation((slug) => ({
      isPending: slug === 'firstAid',
      viewGuide,
    }) as unknown as ReturnType<typeof useGuidePdfPreview>);

    const { rerender } = render(<RelevantGuides />);
    rerender(<RelevantGuides />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[2]).toBeDisabled();
    expect(buttons[2].querySelector('.animate-spin')).not.toBeNull();
    expect(buttons[0]).toBeEnabled();
  });
});
