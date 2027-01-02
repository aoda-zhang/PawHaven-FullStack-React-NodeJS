// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { AuthUser, AnimalFollowResult } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    mocks.status = status();
    mocks.isLoading = false;
    mocks.followIsPending = false;
    mocks.followIsError = false;
    mocks.unfollowIsPending = false;
    mocks.unfollowIsError = false;
  });

  it('prompts a guest to sign up instead of calling the follow mutation', async () => {
    renderFollow();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: /rescueDetail\.follow$/ }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText('rescueDetail.follow_signup_message'),
    ).toBeVisible();
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('navigates to registration when the guest chooses sign up', async () => {
    renderFollow();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: /rescueDetail\.follow$/ }));
    await userEvent
      .setup()
      .click(
        screen.getByRole('button', { name: 'rescueDetail.follow_signup_cta' }),
      );

    expect(mocks.navigate).toHaveBeenCalledWith('/auth/register');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('closes the prompt when the guest chooses maybe later', async () => {
    renderFollow();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: /rescueDetail\.follow$/ }));
    await userEvent.setup().click(
      screen.getByRole('button', {
        name: 'rescueDetail.follow_signup_dismiss',
      }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('does not show a stale following state to a guest', async () => {
    mocks.status = status({ isFollowing: true });

    renderFollow();

    expect(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('disables follow while the current user is loading', async () => {
    mocks.userIsLoading = true;

    renderFollow();

    expect(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    ).toBeDisabled();
  });

  it('keeps follow unavailable when the current-user check fails', async () => {
    mocks.userIsError = true;

    renderFollow();

    expect(
      screen.getByRole('button', { name: /rescueDetail\.follow$/ }),
    ).toBeDisabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });

  it('surfaces a follow mutation error', async () => {
    mocks.user = authenticatedUser;
    mocks.followIsError = true;

    renderFollow();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'rescueDetail.follow_error',
    );
  });

  it('disables follow while a mutation is pending to prevent duplicate submissions', async () => {
    mocks.user = authenticatedUser;
    mocks.followIsPending = true;

    renderFollow();

    const button = screen.getByRole('button', {
      name: /rescueDetail\.follow$/,
    });
    expect(button).toBeDisabled();
    await userEvent.setup().click(button);
    expect(mocks.followMutate).not.toHaveBeenCalled();
  });
});
