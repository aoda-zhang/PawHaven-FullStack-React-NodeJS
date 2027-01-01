// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { RescueDetail } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RescueDetailContent } from '../components/RescueDetailContent';

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en-US' },
    }),
  };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...(actual as Record<string, unknown>),
    useNavigate: () => vi.fn(),
  };
});

vi.mock('@pawhaven/ui', async () => {
  const actual =
    await vi.importActual<typeof import('@pawhaven/ui')>('@pawhaven/ui');
  return {
    ...actual,
    Carousel: ({ images }: { images: string[] }) => (
      <div data-testid="detail-photo-carousel">{images.join(',')}</div>
    ),
  };
});

vi.mock('../components/AnimalFollow', () => ({
  AnimalFollow: () => null,
}));

vi.mock('../components/RescueTimeline', () => ({
  RescueTimeline: ({
    updates,
  }: {
    updates: Array<{ description: string; author: string }>;
  }) => (
    <div>
      <span data-testid="timeline-description">{updates[0].description}</span>
      <span data-testid="timeline-author">{updates[0].author}</span>
    </div>
  ),
}));

const buildAnimal = (reporterName: string | null): RescueDetail => ({
  id: 'PAW-0001',
  animalType: 'cat',
  age: 'adult',
  status: 'needsHelp',
  statusDescription: null,
  description: 'Injured cat found near the park',
  size: 'medium',
  animalCount: 1,
  appearance: { color: 'ginger' },
  location: { address: 'PawHaven Street 1' },
  photos: [],
  distance: 1.2,
  reporter: { reporterId: 'user-1', reporterName },
  reportedAt: '2026-09-16T10:00:00.000Z',
});

const renderAnimal = (animal: RescueDetail) => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <RescueDetailContent animal={animal} />
    </QueryClientProvider>,
  );
  view.rerender(
    <QueryClientProvider client={queryClient}>
      <RescueDetailContent animal={animal} />
    </QueryClientProvider>,
  );

  return view;
};

const renderContent = (reporterName: string | null) =>
  renderAnimal(buildAnimal(reporterName));

describe('RescueDetailContent', () => {
  it('does not render the removed volunteer or share cards', () => {
    renderContent('PawRescuer');

    expect(
      screen.queryByText('rescueDetail.no_volunteer'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('rescueDetail.share_case'),
    ).not.toBeInTheDocument();
  });

  it('renders the photo carousel and location overlay when photos exist', () => {
    const animal = {
      ...buildAnimal('PawRescuer'),
      photos: ['/cat.jpg', '/cat-side.jpg'],
    };
    renderAnimal(animal);

    expect(screen.getByTestId('detail-photo-carousel')).toHaveTextContent(
      '/cat.jpg,/cat-side.jpg',
    );
    expect(screen.getByText('PawHaven Street 1')).toBeInTheDocument();
  });

  it('handles an empty description and omits the location when the address is empty', () => {
    const animal = {
      ...buildAnimal('PawRescuer'),
      description: '',
      location: { address: '' },
    };
    renderAnimal(animal);

    expect(screen.getByTestId('timeline-description')).toBeEmptyDOMElement();
    expect(screen.queryByText('PawHaven Street 1')).toBeNull();
    expect(screen.queryByText('Injured cat found near the park')).toBeNull();
  });

  it('renders the typed behavior label for a newly submitted rescue', () => {
    renderAnimal({
      ...buildAnimal('PawRescuer'),
      behavior: 'friendly',
      urgent: true,
    });

    expect(
      screen.getByText('reportAnimal.behavior_friendly'),
    ).toBeInTheDocument();
    expect(screen.queryByText('friendly')).not.toBeInTheDocument();
  });

  it('keeps the legacy status description visible when no behavior enum exists', () => {
    renderAnimal({
      ...buildAnimal('PawRescuer'),
      statusDescription: 'Legacy behavior note',
    });

    expect(screen.getByText('Legacy behavior note')).toBeInTheDocument();
  });

  it('shows the reporter username on the reported entry', () => {
    renderContent('PawRescuer');

    expect(screen.getByText(/PawRescuer/)).toBeInTheDocument();
    expect(screen.queryByText(/common\.anonymous/)).toBeNull();
  });

  it('falls back to the anonymous label when the reporter has no username', () => {
    renderContent(null);

    expect(screen.getByText(/common\.anonymous/)).toBeInTheDocument();
  });
});
