import '@testing-library/jest-dom/vitest';

import type { AuthUser } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GlobalProvider, useGlobalContext } from './GlobalProvider';

import { authQueryKeys } from '@/features/auth/auth.queryKeys';
import { apiClient } from '@/shared/lib/api-client/apiClient';

const mocks = vi.hoisted(() => ({
  changeLanguage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: {
      language: 'en-US',
      resolvedLanguage: 'en-US',
      changeLanguage: mocks.changeLanguage,
    },
  }),
}));

vi.mock('@/shared/lib/api-client/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

const user: AuthUser = {
  userId: 'user-1',
  email: 'user@example.com',
  roles: [],
  status: 'pending',
};

const Probe = () => {
  const { userInfo, authStatus, isAuthenticated, language, changeLanguage } =
    useGlobalContext();

  return (
    <>
      <span data-testid="auth-status">{authStatus}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="user-id">{userInfo?.userId ?? 'none'}</span>
      <span data-testid="language">{language}</span>
      <button type="button" onClick={() => changeLanguage('de-DE')}>
        change language
      </button>
    </>
  );
};

const renderProvider = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <GlobalProvider>{children}</GlobalProvider>
    </QueryClientProvider>
  );

  return render(<Probe />, { wrapper: Wrapper });
};

describe('GlobalProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exposes the backend-validated authenticated user', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(user as never);

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated',
      );
    });
    expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('user-id')).toHaveTextContent('user-1');
  });

  it('distinguishes an anonymous session from a failed session lookup', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      Object.assign(new Error('Unauthorized'), { status: 401 }),
    );

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    });
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
  });

  it('keeps transient backend failures unavailable rather than anonymous', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(
      Object.assign(new Error('Service unavailable'), { status: 503 }),
    );

    renderProvider();

    await waitFor(
      () => {
        expect(screen.getByTestId('auth-status')).toHaveTextContent(
          'unavailable',
        );
      },
      { timeout: 5000 },
    );
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
  });

  it('does not expose cached identity after a background session check fails', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retryDelay: 0 } },
    });
    queryClient.setQueryData(authQueryKeys.current(), user, { updatedAt: 0 });
    vi.mocked(apiClient.get).mockRejectedValue(
      Object.assign(new Error('Service unavailable'), { status: 503 }),
    );

    const Wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <GlobalProvider>{children}</GlobalProvider>
      </QueryClientProvider>
    );

    render(<Probe />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'unavailable',
      );
    });
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('user-id')).toHaveTextContent('none');
  });

  it('exposes the active i18next language and delegates language changes', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(user as never);

    renderProvider();

    expect(screen.getByTestId('language')).toHaveTextContent('en-US');
    fireEvent.click(screen.getByRole('button', { name: 'change language' }));

    await waitFor(() => {
      expect(mocks.changeLanguage).toHaveBeenCalledWith('de-DE');
    });
  });
});
