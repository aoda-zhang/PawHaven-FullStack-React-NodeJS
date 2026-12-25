import { Button } from '@pawhaven/ui';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type FollowActionState =
  | { status: 'idle' }
  | { status: 'pending'; action: 'follow' | 'unfollow' }
  | { status: 'error'; action: 'follow' | 'unfollow' };

interface FollowButtonProps {
  isFollowing: boolean;
  isStatusLoading: boolean;
  actionState: FollowActionState;
  onFollow: () => void;
  onUnfollow: () => void;
}

export const FollowButton = ({
  isFollowing,
  isStatusLoading,
  actionState,
  onFollow,
  onUnfollow,
}: FollowButtonProps) => {
  const { t } = useTranslation();
  const isActionPending = actionState.status === 'pending';
  const isBusy = isStatusLoading || isActionPending;

  const handleClick = () => {
    if (isBusy) return;

    if (isFollowing) {
      onUnfollow();
      return;
    }

    onFollow();
  };

  const errorKey =
    actionState.status === 'error'
      ? actionState.action === 'follow'
        ? 'rescueDetail.follow_error'
        : 'rescueDetail.unfollow_error'
      : null;

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={isFollowing ? 'secondary' : 'outline'}
        className="w-full"
        loading={isBusy}
        disabled={isBusy}
        aria-pressed={isFollowing}
        aria-busy={isBusy}
        onClick={handleClick}
      >
        {isFollowing ? (
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden="true" />
        )}
        {t(isFollowing ? 'rescueDetail.following' : 'rescueDetail.follow')}
      </Button>
      {errorKey && (
        <p role="alert" className="text-error text-center text-xs">
          {t(errorKey)}
        </p>
      )}
    </div>
  );
};
