// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { RescueDetail as RescueDetailData } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { rescueDetailRoute } from '../route';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn(), postBlob: vi.fn() },
}));

vi.mock('../components/AnimalFollow', () => ({
  AnimalFollow: () => <section>animal-follow-widget</section>,
}));

vi.mock('@pawhaven/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pawhaven/ui')>()),
  Carousel: ({ images }: { images: string[] }) => (
    <div data-testid="animal-photo-carousel">{images.join(',')}</div>
  ),
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US' },
  }),
}));

const animal: RescueDetailData = {
  id: 'PAW-0001',
  animalType: 'cat',
  age: 'adult',
  status: 'needsHelp',
  statusDescription: 'friendly',
  description: 'An injured cat needs help',
  size: 'medium',
  animalCount: 1,
  appearance: { color: 'ginger' },
  location: { address: 'Central Park' },
  photos: ['/cat.jpg'],
  distance: 1.2,
  reporter: { reporterId: 'reporter-1', reporterName: 'PawRescuer' },
  reportedAt: '2026-09-16T10:00:00.000Z',
};

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const renderDetailRoute = (
  initialEntries: string[],
  initialIndex = initialEntries.length - 1,
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <Suspense fallback={<p>loading-detail</p>}>
            <Outlet />
          </Suspense>
        ),
        children: [
          { path: 'rescue-cases', Component: () => <h1>rescue-cases-page</h1> },
          rescueDetailRoute,
        ],
      },
    ],
    { initialEntries, initialIndex },
  );

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
};

const installBlobUrlApi = () => {
  const createObjectURL = vi.fn(() => 'blob:guide-preview');
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectURL,
  });
  return { revokeObjectURL };
};

describe('RescueDetail route user journeys', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.postBlob).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        value: originalCreateObjectURL,
      });
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        value: originalRevokeObjectURL,
      });
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
  });

  it('loads the selected case, previews a relevant guide and returns to the case list', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.get).mockResolvedValueOnce(animal);
    const pdf = new Blob(['guide pdf'], { type: 'application/pdf' });
    vi.mocked(apiClient.postBlob).mockResolvedValueOnce(pdf);
    const { revokeObjectURL } = installBlobUrlApi();
    const previewWindow = {
      opener: window,
      addEventListener: vi.fn(),
    } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(previewWindow);

    const router = renderDetailRoute([
      '/rescue-cases',
      '/rescue/detail/PAW-0001',
    ]);

    expect(
      await screen.findAllByText(
        'An injured cat needs help',
        {},
        { timeout: 10_000 },
      ),
    ).toHaveLength(2);
    expect(screen.getByText('animal-follow-widget')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'reportAnimal.rescue_timeline' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/PawRescuer/)).toBeInTheDocument();
    expect(screen.getByTestId('animal-photo-carousel')).toHaveTextContent(
      '/cat.jpg',
    );
    expect(apiClient.get).toHaveBeenCalledWith('/core/rescues/PAW-0001');

    await user.click(
      screen.getByRole('button', {
        name: /rescueDetail\.guide_injured/,
      }),
    );

    await waitFor(() => {
      expect(apiClient.postBlob).toHaveBeenCalledWith('/core/guide/pdf', {
        template: 'injuryResponse',
      });
      expect(window.open).toHaveBeenCalledWith('blob:guide-preview', '_blank');
    });
    expect(previewWindow.opener).toBeNull();

    const [eventName, pageHideHandler] = (
      previewWindow.addEventListener as ReturnType<typeof vi.fn>
    ).mock.calls[0]!;
    expect(eventName).toBe('pagehide');
    pageHideHandler();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:guide-preview');

    await user.click(
      screen.getByRole('button', { name: 'rescueCases.back_to_cases' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'rescue-cases-page' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/rescue-cases');
  });

  it('renders safe fallbacks for an empty description and anonymous reporter', async () => {
    const incompleteAnimal: RescueDetailData = {
      ...animal,
      id: 'PAW-0002',
      description: '',
      photos: [],
      reporter: { reporterId: 'reporter-2', reporterName: null },
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce(incompleteAnimal);

    renderDetailRoute(['/rescue/detail/PAW-0002']);

    expect(
      await screen.findByRole(
        'heading',
        { name: 'rescueDetail.basic_info' },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/common\.anonymous/)).toBeInTheDocument();
    expect(
      screen.queryByTestId('animal-photo-carousel'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('An injured cat needs help'),
    ).not.toBeInTheDocument();
  });
});
