import '@testing-library/jest-dom/vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RescueCasesPage } from '../index';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const mocks = vi.hoisted(() => ({
  t: vi.fn((key: string) => key),
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: mocks.t,
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  return {
    ...actual,
    ArrowLeft: () => null,
    ArrowRight: () => null,
    Clock: () => null,
    MapPin: () => null,
    User: () => null,
    ChevronRight: () => null,
  };
});

const mockCases = [
  {
    id: 'PAW-0001',
    title: 'Cat needs help',
    image: '/cat.jpg',
    status: 'needsHelp' as const,
    animalType: 'cat',
    location: 'Central Park',
    description: 'A cat needs assistance',
    reporterId: 'reporter-1',
    reportedAt: '2026-08-22T10:00:00.000Z',
    distance: 1.2,
  },
  {
    id: 'PAW-0002',
    title: 'Dog rescue in progress',
    image: '/dog.jpg',
    status: 'rescueInProgress' as const,
    animalType: 'dog',
    location: 'Riverside',
    description: 'A dog is being rescued',
    reporterId: 'reporter-2',
    reportedAt: '2026-08-23T10:00:00.000Z',
    distance: 2.4,
  },
];

const RescueCaseDestination = () => {
  const { animalID } = useParams();
  return <h1>rescue-detail:{animalID}</h1>;
};

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
  const router = createMemoryRouter([
    { path: '/', Component: RescueCasesPage },
    {
      path: '/rescue/detail/:animalID',
      Component: RescueCaseDestination,
    },
  ]);

  return {
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
};

describe('RescueCasesPage user journey', () => {
  beforeEach(() => {
    mocks.t.mockClear();
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.get).mockResolvedValue(mockCases);
  });

  it('loads cases from the API, filters them by status and opens the selected case', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    expect(await screen.findByText('Cat needs help')).toBeInTheDocument();
    expect(screen.getByText('Dog rescue in progress')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/core/rescues', undefined);
    expect(screen.getByText('rescueCases.status_summary')).toBeInTheDocument();
    expect(mocks.t).toHaveBeenCalledWith('rescueCases.status_summary', {
      needsHelpCount: 1,
      rescueInProgressCount: 1,
    });

    await user.click(
      screen.getByRole('button', { name: 'rescueStatus.needs_help' }),
    );

    expect(screen.getByText('Cat needs help')).toBeInTheDocument();
    expect(
      screen.queryByText('Dog rescue in progress'),
    ).not.toBeInTheDocument();
    expect(mocks.t).toHaveBeenCalledWith('rescueCases.status_summary', {
      needsHelpCount: 1,
      rescueInProgressCount: 0,
    });

    await user.click(screen.getByRole('button', { name: /Cat needs help/ }));

    expect(
      await screen.findByRole('heading', {
        name: 'rescue-detail:PAW-0001',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/rescue/detail/PAW-0001');
  });

  it('shows the empty state when the selected status has no matching cases', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.get).mockResolvedValueOnce([mockCases[0]]);
    renderPage();

    expect(await screen.findByText('Cat needs help')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'rescueStatus.rescue_in_progress',
      }),
    );

    expect(screen.getByText('rescueCases.no_cases_found')).toBeInTheDocument();
    expect(screen.queryByText('Cat needs help')).not.toBeInTheDocument();
  });

  it('shows the empty state when the API returns no cases', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce([]);

    renderPage();

    expect(
      await screen.findByText('rescueCases.no_cases_found'),
    ).toBeInTheDocument();
  });
});
