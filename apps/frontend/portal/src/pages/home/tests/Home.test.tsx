import '@testing-library/jest-dom/vitest';

import type { HomeData } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { homeQueryKeys } from '../api/home.queryKeys';
import { Home } from '../index';

import { loadConfig } from '@/config';
import { apiClient } from '@/shared/lib/api-client/apiClient';

vi.mock('@/config', () => ({
  loadConfig: vi.fn(() => ({ featureFlags: { enableAdoption: false } })),
}));

vi.mock('@/shared/lib/api-client/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/app/providers/GlobalProvider', () => ({
  useGlobalContext: () => ({ isAuthenticated: false }),
}));

vi.mock('../components/StrayCTA', () => ({
  StrayCTA: () => null,
}));

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...actual,
    Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en-US' },
    }),
  };
});

vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  return {
    ...actual,
    ArrowRight: () => null,
    ChevronRight: () => null,
    Clock: () => null,
    Heart: () => null,
    MapPin: () => null,
  };
});

const mockHomeData: HomeData = {
  heroStats: {
    totalRescues: 128,
    totalAdopted: 64,
    totalVolunteers: 32,
  },
  latestRescues: [
    {
      id: 'PAW-0001',
      title: 'Test Cat',
      image: '/test.jpg',
      status: 'needsHelp',
      animalType: 'cat',
      location: 'Test Location',
      description: 'Test description',
      reporterId: 'Tester',
      reportedAt: '2026-08-22T10:00:00.000Z',
      distance: 0,
    },
  ],
  adoptablePets: [
    {
      id: 'PET-0001',
      name: 'Milo',
      animalType: 'cat',
      age: '2 years',
      sex: 'male',
      breed: 'Domestic',
      location: 'Test Location',
      waitingDays: 10,
      tags: ['Friendly'],
      photo: '/pet.jpg',
      rescuedFrom: 'Street',
      rescueDuration: '1 month',
      medicalRecords: ['Vaccinated'],
      temperament: 'Calm',
      adoptionStatus: 'available',
    },
  ],
};

const renderPage = (queryClient: QueryClient) => {
  const router = createMemoryRouter([
    {
      path: '/',
      Component: Home,
    },
    {
      path: '/report-animal',
      Component: () => <p>report-animal-page</p>,
    },
  ]);

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
};

describe('Home', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0,
        },
      },
    });
    vi.mocked(loadConfig).mockReturnValue({
      featureFlags: { enableAdoption: false },
    } as ReturnType<typeof loadConfig>);
  });

  it('renders rescue content while adoption is disabled', () => {
    queryClient.setQueryData(homeQueryKeys.content(), mockHomeData);

    renderPage(queryClient);

    expect(screen.getByText('home.hero_headline')).toBeInTheDocument();
    expect(screen.getByText('Test Cat')).toBeInTheDocument();
    expect(screen.queryByText('Milo')).not.toBeInTheDocument();
  });

  it('hides adoption actions, statistics, and catalogue while adoption is disabled', () => {
    queryClient.setQueryData(homeQueryKeys.content(), mockHomeData);

    renderPage(queryClient);

    expect(
      screen.queryByRole('button', { name: 'home.hero_adopt_cta' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('home.hero_stat_adopted'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('home.hero_stat_rescues')).toBeInTheDocument();
    expect(screen.getByText('home.hero_stat_volunteers')).toBeInTheDocument();
    expect(screen.queryByText('Milo')).not.toBeInTheDocument();
  });

  it('renders the existing adoption experience when adoption is enabled', () => {
    vi.mocked(loadConfig).mockReturnValue({
      featureFlags: { enableAdoption: true },
    } as ReturnType<typeof loadConfig>);
    queryClient.setQueryData(homeQueryKeys.content(), mockHomeData);

    renderPage(queryClient);

    expect(
      screen.getByRole('button', { name: 'home.hero_adopt_cta' }),
    ).toBeInTheDocument();
    expect(screen.getByText('home.hero_stat_adopted')).toBeInTheDocument();
    expect(screen.getByText('Milo')).toBeInTheDocument();
  });

  it('sends a guest from the hero CTA to the public report form', async () => {
    queryClient.setQueryData(homeQueryKeys.content(), mockHomeData);

    renderPage(queryClient);

    fireEvent.click(
      screen.getByRole('button', { name: 'home.hero_report_cta' }),
    );

    expect(await screen.findByText('report-animal-page')).toBeInTheDocument();
  });

  it('hands a failed home query to the route error boundary', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('home failed'));

    const router = createMemoryRouter([
      {
        path: '/',
        Component: Home,
        ErrorBoundary: () => <div>home-error</div>,
      },
    ]);

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('home-error')).toBeInTheDocument();
  });
});
