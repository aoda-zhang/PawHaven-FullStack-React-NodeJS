// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FollowButton } from '../components/FollowButton';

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

vi.mock('lucide-react', async () => {
  const actual = await vi.importActual('lucide-react');
  return {
    ...(actual as Record<string, unknown>),
    Bookmark: () => <span data-testid="bookmark-icon" />,
    BookmarkCheck: () => <span data-testid="bookmark-check-icon" />,
  };
});

const renderButton = (
  props: Partial<React.ComponentProps<typeof FollowButton>> = {},
) =>
  render(
    <FollowButton
      isFollowing={false}
      isStatusLoading={false}
      actionState={{ status: 'idle' }}
      onFollow={vi.fn()}
      onUnfollow={vi.fn()}
      {...props}
    />,
  );

describe('FollowButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the follow state when the animal is not followed', () => {
    renderButton();

    expect(screen.getByRole('button')).toHaveTextContent('rescueDetail.follow');
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('bookmark-icon')).toBeInTheDocument();
  });

  it('renders the following state when the animal is followed', () => {
    renderButton({ isFollowing: true });

    expect(screen.getByRole('button')).toHaveTextContent(
      'rescueDetail.following',
    );
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('bookmark-check-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('bookmark-icon')).toBeNull();
  });

  it('calls follow when the animal is not followed', () => {
    const onFollow = vi.fn();
    const onUnfollow = vi.fn();

    renderButton({ onFollow, onUnfollow });
    fireEvent.click(screen.getByRole('button'));

    expect(onFollow).toHaveBeenCalledTimes(1);
    expect(onUnfollow).not.toHaveBeenCalled();
  });

  it('calls unfollow when the animal is already followed', () => {
    const onFollow = vi.fn();
    const onUnfollow = vi.fn();

    renderButton({ isFollowing: true, onFollow, onUnfollow });
    fireEvent.click(screen.getByRole('button'));

    expect(onUnfollow).toHaveBeenCalledTimes(1);
    expect(onFollow).not.toHaveBeenCalled();
  });

  it('disables the control while the follow status is loading', () => {
    renderButton({ isStatusLoading: true });

    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });

  it('disables the control while a follow action is pending', () => {
    renderButton({
      actionState: { status: 'pending', action: 'follow' },
    });

    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the follow error for a failed follow action', () => {
    renderButton({
      actionState: { status: 'error', action: 'follow' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'rescueDetail.follow_error',
    );
  });

  it('shows the unfollow error for a failed unfollow action', () => {
    renderButton({
      isFollowing: true,
      actionState: { status: 'error', action: 'unfollow' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'rescueDetail.unfollow_error',
    );
  });

  it('does not trigger an action while the control is busy', () => {
    const onFollow = vi.fn();

    renderButton({ isStatusLoading: true, onFollow });
    fireEvent.click(screen.getByRole('button'));

    expect(onFollow).not.toHaveBeenCalled();
  });
});
