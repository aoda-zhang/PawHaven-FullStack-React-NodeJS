import '@testing-library/jest-dom/vitest';

import type { AuthUser } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Login } from '../login';
import { Register } from '../register';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en-US' },
    }),
  };
});

const user = {
  userId: 'auth-user-1',
  email: 'person@example.com',
  roles: [],
  status: 'active',
} satisfies AuthUser;

const session = {
  user,
  expires_in: 900,
  session_expires_at: 1_800_000_000,
};

const createRouter = (initialEntry: string) =>
  createMemoryRouter(
    [
      { path: '/auth/login', Component: Login },
      { path: '/auth/register', Component: Register },
      { path: '/', Component: () => <h1>home-page</h1> },
      {
        path: '/rescue-cases',
        Component: () => <h1>rescue-cases-page</h1>,
      },
    ],
    { initialEntries: [initialEntry] },
  );

const renderAuthJourney = (initialEntry: string) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  const router = createRouter(initialEntry);

  return {
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
};

const completeCredentials = async (
  userSession: ReturnType<typeof userEvent.setup>,
) => {
  await userSession.type(
    screen.getByTestId('form-input-email'),
    'person@example.com',
  );
  await userSession.type(screen.getByTestId('form-input-password'), 'Abc123+');
};

describe('Authentication user journeys', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs in and returns the user to the originally requested route', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValueOnce(session);
    const { router } = renderAuthJourney(
      '/auth/login?redirect=%2Frescue-cases',
    );

    await completeCredentials(userSession);
    await userSession.click(screen.getByRole('button', { name: 'auth.login' }));

    expect(
      await screen.findByRole('heading', {
        name: 'rescue-cases-page',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/rescue-cases');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: 'person@example.com',
      password: 'Abc123+',
    });
  });

  it('registers a new user and navigates to the home page', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValueOnce(session);
    const { router } = renderAuthJourney('/auth/register');

    await completeCredentials(userSession);
    await userSession.click(
      screen.getByRole('button', { name: 'auth.signup' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'home-page' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
      email: 'person@example.com',
      password: 'Abc123+',
    });
  });

  it('keeps the login form available when authentication fails', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValueOnce(
      new Error('Invalid credentials'),
    );
    const { router } = renderAuthJourney('/auth/login');

    await completeCredentials(userSession);
    await userSession.click(screen.getByRole('button', { name: 'auth.login' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
        email: 'person@example.com',
        password: 'Abc123+',
      });
    });
    expect(router.state.location.pathname).toBe('/auth/login');
    expect(screen.getByRole('button', { name: 'auth.login' })).toBeEnabled();
  });
  it('lets a visitor close the authentication page and return home', async () => {
    const userSession = userEvent.setup();
    renderAuthJourney('/auth/login');

    await userSession.click(
      screen.getAllByRole('button', { name: 'common.close' })[0]!,
    );

    expect(
      await screen.findByRole('heading', { name: 'home-page' }),
    ).toBeInTheDocument();
  });

  it('keeps the registration form available when registration fails', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValueOnce(
      new Error('Registration failed'),
    );
    const { router } = renderAuthJourney('/auth/register');

    await completeCredentials(userSession);
    await userSession.click(
      screen.getByRole('button', { name: 'auth.signup' }),
    );

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
        email: 'person@example.com',
        password: 'Abc123+',
      });
    });
    expect(router.state.location.pathname).toBe('/auth/register');
    expect(screen.getByRole('button', { name: 'auth.signup' })).toBeEnabled();
  });
});
