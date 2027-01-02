import '@testing-library/jest-dom/vitest';

import type { AuthUser, AnimalFollowResult } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnimalFollow } from '../components/AnimalFollow';

import { apiClient } from '@/shared/utils/apiClient';

Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
  configurable: true,
  value() {
    this.setAttribute('open', '');
  },
});

Object.defineProperty(HTMLDialogElement.prototype, 'close', {
  configurable: true,
  value() {
    this.removeAttribute('open');
  },
});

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

const animalId = 'PAW-0001';
const user = {
  userId: 'rescuer-1',
  email: 'rescuer@example.com',
  roles: ['volunteer'],
  status: 'active',
} satisfies AuthUser;

const followedResult: AnimalFollowResult = {
  animalId,
  isFollowing: true,
  followedAt: '2026-09-16T10:00:00.000Z',
  followerCount: 4,
};

const unfollowedResult: AnimalFollowResult = {
  animalId,
  isFollowing: false,
  followedAt: null,
  followerCount: 3,
};

const unauthorized = () =>
  Object.assign(new Error('Unauthorized'), { status: 401 });

const renderFollow = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AnimalFollow animalId={animalId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('AnimalFollow real user journey', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lets an authenticated user follow and unfollow an animal through the API', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(unfollowedResult);
    vi.mocked(apiClient.post).mockResolvedValueOnce(followedResult);
    vi.mocked(apiClient.put).mockResolvedValueOnce(unfollowedResult);

    renderFollow();

    const followButton = await screen.findByRole('button', {
      name: 'rescueDetail.follow',
    });
    await userSession.click(followButton);

    const followingButton = await screen.findByRole('button', {
      name: 'rescueDetail.following',
    });
    expect(followingButton).toHaveAttribute('aria-pressed', 'true');
    expect(apiClient.post).toHaveBeenCalledWith(
      `/core/animal-follow/${animalId}`,
    );

    await userSession.click(followingButton);

    expect(
      await screen.findByRole('button', { name: 'rescueDetail.follow' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(apiClient.put).toHaveBeenCalledWith(
      `/core/animal-follow/${animalId}`,
    );
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
    expect(apiClient.get).toHaveBeenCalledWith(
      `/core/animal-follow/${animalId}/status`,
    );
  });

  it('rolls back the optimistic follow state when the API request fails', async () => {
    const userSession = userEvent.setup();
    let rejectFollow: ((error: Error) => void) | undefined;
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(unfollowedResult);
    vi.mocked(apiClient.post).mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectFollow = reject;
      }),
    );

    renderFollow();

    await userSession.click(
      await screen.findByRole('button', { name: 'rescueDetail.follow' }),
    );
    expect(
      await screen.findByRole('button', { name: 'rescueDetail.following' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await act(async () => {
      rejectFollow?.(new Error('follow failed'));
    });

    const rolledBackButton = await screen.findByRole('button', {
      name: 'rescueDetail.follow',
    });
    expect(rolledBackButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('restores the following state when an optimistic unfollow fails', async () => {
    const userSession = userEvent.setup();
    let rejectUnfollow: ((error: Error) => void) | undefined;
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(followedResult);
    vi.mocked(apiClient.put).mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectUnfollow = reject;
      }),
    );

    renderFollow();

    await userSession.click(
      await screen.findByRole('button', { name: 'rescueDetail.following' }),
    );
    expect(
      await screen.findByRole('button', { name: 'rescueDetail.follow' }),
    ).toHaveAttribute('aria-pressed', 'false');

    await act(async () => {
      rejectUnfollow?.(new Error('unfollow failed'));
    });

    const restoredButton = await screen.findByRole('button', {
      name: 'rescueDetail.following',
    });
    expect(restoredButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('prompts an anonymous visitor to sign up without sending a follow request', async () => {
    const userSession = userEvent.setup();
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(unauthorized())
      .mockResolvedValueOnce(unfollowedResult);

    renderFollow();

    await userSession.click(
      await screen.findByRole('button', { name: 'rescueDetail.follow' }),
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
