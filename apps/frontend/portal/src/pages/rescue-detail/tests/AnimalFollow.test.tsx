// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { AuthUser, AnimalFollowResult } from '@pawhaven/shared/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnimalFollow } from '../components/AnimalFollow';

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

const mocks = vi.hoisted(() => ({
  followMutate: vi.fn(),
  unfollowMutate: vi.fn(),
  navigate: vi.fn(),
  user: null as AuthUser | null,
  userIsLoading: false,
  userIsError: false,
  refetchCurrentUser: vi.fn(),
  status: undefined as AnimalFollowResult | undefined,
  isLoading: false,
  followIsPending: false,
  followIsError: false,
  unfollowIsPending: false,
  unfollowIsError: false,
}));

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
    useNavigate: () => mocks.navigate,
  };
});

vi.mock('@/shared/features/auth/api', () => ({
  useUser: () => ({
    data: mocks.user,
    isLoading: mocks.userIsLoading,
    isError: mocks.userIsError,
    refetch: mocks.refetchCurrentUser,
  }),
}));

vi.mock('../api/rescueDetail.queries', () => ({
  useFollowStatus: () => ({
    data: mocks.status,
    isLoading: mocks.isLoading,
  }),
}));

vi.mock('../api/rescueDetail.mutations', () => ({
  useFollowAnimal: () => ({
    mutate: mocks.followMutate,
    isPending: mocks.followIsPending,
    isError: mocks.followIsError,
  }),
  useUnfollowAnimal: () => ({
    mutate: mocks.unfollowMutate,
    isPending: mocks.unfollowIsPending,
    isError: mocks.unfollowIsError,
  }),
}));

const animalId = 'PAW-0001';

const status = (
  overrides: Partial<AnimalFollowResult> = {},
): AnimalFollowResult => ({
  animalId,
  isFollowing: false,
  followedAt: null,
  followerCount: 7,
  ...overrides,
});

const authenticatedUser = {
  userId: 'user-1',
  email: 'user@example.com',
  roles: ['volunteer'],
  status: 'active',
} satisfies AuthUser;

const renderFollow = () => render(<AnimalFollow animalId={animalId} />);

describe('AnimalFollow', () => {
  beforeEach(() => {
    mocks.followMutate.mockReset();
    mocks.unfollowMutate.mockReset();
    mocks.navigate.mockReset();
    mocks.user = null;
    mocks.userIsLoading = false;
    mocks.userIsError = false;
    mocks.refetchCurrentUser.mockReset();
    mocks.status = status();
    mocks.isLoading = false;
    mocks.followIsPending = false;
    mocks.followIsError = false;
    mocks.unfollowIsPending = false;
    mocks.unfollowIsError = false;
  });

  it('prompts a guest to sign up instead of calling the follow mutation', () => {
    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText('rescueDetail.follow_signup_message'),
    ).toBeVisible();
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('navigates to registration when the guest chooses sign up', () => {
    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'rescueDetail.follow_signup_cta' }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith('/auth/register');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('closes the prompt when the guest chooses maybe later', () => {
    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'rescueDetail.follow_signup_dismiss',
      }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('follows immediately when an authenticated user clicks follow', () => {
    mocks.user = authenticatedUser;

    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    );

    expect(mocks.followMutate).toHaveBeenCalledWith(animalId);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('unfollows immediately when an authenticated user clicks following', () => {
    mocks.user = authenticatedUser;
    mocks.status = status({ isFollowing: true });

    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.following/ }),
    );

    expect(mocks.unfollowMutate).toHaveBeenCalledWith(animalId);
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('does not show a stale following state to a guest', () => {
    mocks.status = status({ isFollowing: true });

    renderFollow();

    expect(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('disables follow while the current user is loading', () => {
    mocks.userIsLoading = true;

    renderFollow();

    expect(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    ).toBeDisabled();
  });

  it('shows the current-user error and lets the user retry the check', () => {
    mocks.userIsError = true;

    renderFollow();

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.followMutate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'auth.current_user_check_failed',
    );
    fireEvent.click(screen.getByRole('button', { name: 'auth.retry' }));
    expect(mocks.refetchCurrentUser).toHaveBeenCalledOnce();
  });

  it('disables follow while a mutation is pending to prevent duplicate submissions', () => {
    mocks.user = authenticatedUser;
    mocks.followIsPending = true;

    renderFollow();

    const button = screen.getByRole('button', {
      name: /rescueDetail\.follow$/,
    });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });
});
