import '@testing-library/jest-dom/vitest';

import type { AuthUser, BootstrapData } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RootLayout } from '../RootLayout';

import { apiClient } from '@/shared/utils/apiClient';

const currentUser: AuthUser = {
  userId: 'user-1',
  email: 'rescuer@example.com',
  roles: ['volunteer'],
  status: 'active',
};

const bootstrapData: BootstrapData = {
  menus: [],
  permissions: [],
};

vi.mock('@/app/store/globalReducer', () => ({
  useGlobalState: () => ({ isSysMaintain: true }),
}));

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

vi.mock('../RootLayoutMenu', () => ({
  RootLayoutMenu: () => <nav aria-label="test-main-menu">main-menu</nav>,
}));

vi.mock('../RootLayoutFooter', () => ({
  RootLayoutFooter: () => <footer>test-footer</footer>,
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US' },
  }),
}));

const renderLayout = (initialEntry: string) => {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        Component: RootLayout,
        children: [
          { index: true, Component: () => <h1>home-outlet</h1> },
          {
            path: 'auth/login',
            handle: { isMenuAvailable: false, isFooterAvailable: false },
            Component: () => <h1>login-outlet</h1>,
          },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return {
    router,
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
};

describe('RootLayout route journeys', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.get).mockImplementation(async (url) => {
      if (url === '/auth/me') return currentUser;
      if (url === 'core/bootstrap') return bootstrapData;
      throw new Error(`Unexpected GET request: ${String(url)}`);
    });
  });

  it('loads the public user and bootstrap data before rendering the public shell', async () => {
    renderLayout('/');

    expect(
      await screen.findByRole('heading', { name: 'home-outlet' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'test-main-menu' }),
    ).toBeInTheDocument();
    expect(screen.getByText('test-footer')).toBeInTheDocument();
    expect(
      screen.getByText('maintenance.mock_data_warning'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
      expect(apiClient.get).toHaveBeenCalledWith('core/bootstrap');
    });
  });

  it('skips session and bootstrap requests and hides the public shell on auth routes', async () => {
    renderLayout('/auth/login');

    expect(
      await screen.findByRole('heading', { name: 'login-outlet' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'test-main-menu' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('test-footer')).not.toBeInTheDocument();
    expect(
      screen.queryByText('maintenance.mock_data_warning'),
    ).not.toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
