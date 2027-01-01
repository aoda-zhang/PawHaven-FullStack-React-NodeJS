import { Button } from '@pawhaven/ui';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FollowButtonProps {
  isFollowing: boolean;
  isLoading?: boolean;
  isPending?: boolean;
  onFollow?: () => void;
  onUnfollow?: () => void;
}

export const FollowButton = ({
  isFollowing,
  isLoading = false,
  isPending = false,
  onFollow,
  onUnfollow,
}: FollowButtonProps) => {
  const { t } = useTranslation();

  const handleClick = () => {
    if (isFollowing && onUnfollow) {
      onUnfollow();
      return;
    }
    if (!isFollowing && onFollow) {
      onFollow();
    }
  };

  return (
    <Button
      type="button"
      variant={isFollowing ? 'secondary' : 'outline'}
      className="w-full"
      loading={isPending}
      disabled={isLoading || isPending}
      aria-pressed={isFollowing}
      onClick={handleClick}
    >
      {isFollowing ? (
        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Bookmark className="h-4 w-4" aria-hidden="true" />
      )}
      {t(isFollowing ? 'rescueDetail.following' : 'rescueDetail.follow')}
    </Button>
  );
};
