import '@testing-library/jest-dom/vitest';

import { AnimalStatusSchema, type RescueListItem } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RescueCasesSection } from './RescueCasesSection';
import { RescueCasesSectionSkeleton } from './RescueCasesSectionSkeleton';

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, options?: Record<string, unknown>) =>
        options === undefined ? key : `${key}:${JSON.stringify(options)}`,
      i18n: { language: 'en-US' },
    }),
  };
});

vi.mock('lucide-react', async () => {
  const actual = await vi.importActual('lucide-react');
  return {
    ...actual,
    ArrowRight: () => null,
    Clock: () => null,
    MapPin: () => null,
  };
});

const mockCase: RescueListItem = {
  id: 'PAW-0001',
  title: 'Test Cat',
  image: '/test.jpg',
  status: 'needsHelp',
  animalType: 'cat',
  location: 'Test Location',
  description: 'Test description',
  reporterId: 'Tester',
  reportedAt: '2026-08-22T10:00:00.000Z',
  distance: 1.2,
};

describe('RescueCasesSection', () => {
  it('renders skeleton while loading', () => {
    render(<RescueCasesSection cases={[]} onCaseClick={vi.fn()} isLoading />);

    expect(screen.getByTestId('rescue-cases-skeleton')).toBeDefined();
    expect(screen.queryByText('rescueCases.no_cases_found')).toBeNull();
  });

  it('renders cases after loading', () => {
    render(<RescueCasesSection cases={[mockCase]} onCaseClick={vi.fn()} />);

    expect(screen.queryByTestId('rescue-cases-skeleton')).toBeNull();
    expect(screen.getByText('Test Cat')).toBeDefined();
  });

  it('renders the empty state when there are no cases', () => {
    render(<RescueCasesSection cases={[]} onCaseClick={vi.fn()} />);

    expect(screen.getByText('rescueCases.no_cases_found')).toBeInTheDocument();
  });

  it('renders the empty state when cases are omitted', () => {
    render(<RescueCasesSection onCaseClick={vi.fn()} />);

    expect(screen.getByText('rescueCases.no_cases_found')).toBeInTheDocument();
  });

  it('treats a null case collection as an empty list', () => {
    render(
      <RescueCasesSection
        cases={null as unknown as RescueListItem[]}
        onCaseClick={vi.fn()}
      />,
    );

    expect(screen.getByText('rescueCases.no_cases_found')).toBeInTheDocument();
  });

  it('keeps the loading state when cases exist and the summary is disabled', () => {
    render(
      <RescueCasesSection
        cases={[mockCase]}
        onCaseClick={vi.fn()}
        isLoading
        showStatusSummary={false}
      />,
    );

    expect(screen.getByTestId('rescue-cases-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Test Cat')).toBeNull();
    expect(screen.queryByText((text) => text.startsWith('rescueCases.status_summary'))).toBeNull();
  });

  it('hides the status summary while loading', () => {
    render(<RescueCasesSection cases={[]} onCaseClick={vi.fn()} isLoading />);

    expect(screen.queryByText((text) => text.startsWith('rescueCases.status_summary'))).toBeNull();
  });

  it('hides the status summary when explicitly disabled', () => {
    render(
      <RescueCasesSection
        cases={[mockCase]}
        onCaseClick={vi.fn()}
        showStatusSummary={false}
      />,
    );

    expect(screen.queryByText((text) => text.startsWith('rescueCases.status_summary'))).toBeNull();
  });

  it('shows the status summary once loading finishes', () => {
    render(<RescueCasesSection cases={[mockCase]} onCaseClick={vi.fn()} />);

    expect(screen.getByText((text) => text.startsWith('rescueCases.status_summary'))).toBeDefined();
  });

  it('renders the status summary through the count translations', () => {
    render(
      <RescueCasesSection
        cases={[
          mockCase,
          { ...mockCase, id: 'PAW-0002', status: 'rescueInProgress' },
        ]}
        onCaseClick={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'rescueCases.status_summary:{"needsHelpCount":1,"rescueInProgressCount":1}',
      ),
    ).toBeDefined();
  });

  it('renders every supported rescue status badge', () => {
    const statusLabelKeys = {
      pendingReview: 'rescueStatus.pending_review',
      needsHelp: 'rescueStatus.needs_help',
      rejected: 'rescueStatus.rejected',
      rescueInProgress: 'rescueStatus.rescue_in_progress',
      underTreatment: 'rescueStatus.under_treatment',
      recovering: 'rescueStatus.recovering',
      awaitingAdoption: 'rescueStatus.awaiting_adoption',
      adopted: 'rescueStatus.adopted',
      deceased: 'rescueStatus.deceased',
    } as const;
    const cases = AnimalStatusSchema.options.map((status, index) => ({
      ...mockCase,
      id: `PAW-${index + 1}`,
      title: `Test Animal ${index + 1}`,
      status,
    }));

    render(<RescueCasesSection cases={cases} onCaseClick={vi.fn()} />);

    for (const status of AnimalStatusSchema.options) {
      expect(screen.getByText(statusLabelKeys[status])).toBeInTheDocument();
    }
  });

  it('calls the see-all handler when the action is selected', async () => {
    const user = userEvent.setup();
    const onSeeAll = vi.fn();
    render(
      <RescueCasesSection
        cases={[mockCase]}
        onCaseClick={vi.fn()}
        onSeeAll={onSeeAll}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'common.view_all' }));

    expect(onSeeAll).toHaveBeenCalledOnce();
  });

  it('renders the placeholder and omits distance when those values are unavailable', () => {
    render(
      <RescueCasesSection
        cases={[{ ...mockCase, image: '', distance: 0 }]}
        onCaseClick={vi.fn()}
      />,
    );

    expect(screen.queryByRole('img', { name: 'Test Cat' })).toBeNull();
    expect(screen.queryByText('0 km')).toBeNull();
  });

  it('renders a placeholder image while retaining a positive distance', () => {
    render(
      <RescueCasesSection
        cases={[{ ...mockCase, image: '' }]}
        onCaseClick={vi.fn()}
      />,
    );

    expect(screen.queryByRole('img', { name: 'Test Cat' })).toBeNull();
    expect(screen.getByText('1.2 km')).toBeInTheDocument();
  });

  it('renders the image while omitting a zero distance', () => {
    render(
      <RescueCasesSection
        cases={[{ ...mockCase, distance: 0 }]}
        onCaseClick={vi.fn()}
      />,
    );

    expect(screen.getByRole('img', { name: 'Test Cat' })).toHaveAttribute(
      'src',
      '/test.jpg',
    );
    expect(screen.queryByText('0 km')).toBeNull();
  });

  it('exposes each case as a native button that reports its id', async () => {
    const onCaseClick = vi.fn();
    render(<RescueCasesSection cases={[mockCase]} onCaseClick={onCaseClick} />);

    const card = screen.getByRole('button', { name: 'Test Cat' });
    expect(card).toHaveAttribute('type', 'button');
    expect(card).not.toHaveAttribute('role');
    expect(card).not.toHaveAttribute('tabindex');

    await userEvent.click(card);
    expect(onCaseClick).toHaveBeenCalledWith('PAW-0001');
  });
});

describe('RescueCasesSectionSkeleton', () => {
  it('renders no skeleton cards when the requested count is zero', () => {
    const { container } = render(<RescueCasesSectionSkeleton count={0} />);

    expect(
      container.querySelectorAll('[data-testid="rescue-cases-skeleton"] > div'),
    ).toHaveLength(0);
  });

  it('uses the default skeleton card count when no count is provided', () => {
    const { container } = render(<RescueCasesSectionSkeleton />);

    expect(
      container.querySelectorAll('[data-testid="rescue-cases-skeleton"] > div'),
    ).toHaveLength(4);
  });

  it('renders the requested number of skeleton cards', () => {
    const { container } = render(<RescueCasesSectionSkeleton count={2} />);

    expect(
      container.querySelectorAll('[data-testid="rescue-cases-skeleton"] > div'),
    ).toHaveLength(2);
  });
});
