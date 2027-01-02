import '@testing-library/jest-dom/vitest';

import type { MenuItem } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RootLayoutMenu } from '../RootLayoutMenu';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@pawhaven/frontend-core', () => ({
  Brand: ({ navigate }: { navigate: (to: string) => void }) => (
    <button type="button" onClick={() => navigate('/')}>
      brand-home
    </button>
  ),
  LanguageSelector: () => null,
}));

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { post: vi.fn() },
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('lucide-react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('lucide-react')>()),
  Menu: () => <span data-testid="menu-icon" />,
  X: () => <span data-testid="close-icon" />,
}));

const menuItems: MenuItem[] = [
  { label: 'menu.home', to: '/', classNames: ['menuItem'], order: 0 },
  {
    label: 'menu.login',
    to: '/auth/login',
    classNames: ['login'],
    order: 1,
  },
  {
    label: 'menu.logout',
    to: '/auth/logout',
    classNames: ['logout'],
    order: 2,
  },
];

const MenuRoute = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <RootLayoutMenu
      menuItems={menuItems}
      navigate={navigate}
      activePath={pathname}
    />
  );
};

const renderMenu = (initialEntry = '/') => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(
    [
      { path: '/', Component: MenuRoute },
      { path: '/rescue-cases', Component: MenuRoute },
      { path: '/auth/login', Component: () => <h1>login-page</h1> },
    ],
    { initialEntries: [initialEntry] },
  );

  return {
    queryClient,
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
};

describe('RootLayoutMenu user journeys', () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it('navigates to the selected route', async () => {
    const user = userEvent.setup();
    const { router } = renderMenu('/rescue-cases');

    await user.click(screen.getAllByRole('button', { name: 'menu.home' })[0]!);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('opens the mobile navigation and closes it after selecting a route', async () => {
    const user = userEvent.setup();
    const { router } = renderMenu('/rescue-cases');

    await user.click(
      screen.getByRole('button', { name: 'common.open_navigation' }),
    );

    const mobileNavigation = screen.getByRole('navigation', {
      name: 'Mobile navigation',
    });
    await user.click(
      within(mobileNavigation).getByRole('button', { name: 'menu.home' }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(
      screen.getByRole('button', { name: 'common.open_navigation' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('logs out through the API, clears session data and returns to login', async () => {
    const user = userEvent.setup();
    const { router, queryClient } = renderMenu('/rescue-cases');
    queryClient.setQueryData(homeQueryKeys.content(), { title: 'cached home' });
    vi.mocked(apiClient.post).mockResolvedValueOnce(undefined);

    await user.click(screen.getByRole('button', { name: 'menu.logout' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/auth/login'),
    );
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout');
    expect(queryClient.getQueryState(homeQueryKeys.content())).toBeUndefined();
    expect(
      await screen.findByRole('heading', { name: 'login-page' }),
    ).toBeInTheDocument();
  });
});
