import { Button, Dialog } from '@pawhaven/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  useFollowAnimal,
  useUnfollowAnimal,
} from '../api/rescueDetail.mutations';
import { useFollowStatus } from '../api/rescueDetail.queries';

import { FollowButton, type FollowActionState } from './FollowButton';
import { FollowerCount } from './FollowerCount';

import { useGlobalContext } from '@/app/providers/GlobalProvider';
import { routePaths } from '@/app/router/routePaths';

export const AnimalFollow = ({ animalId }: { animalId: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated } = useGlobalContext();
  const { data: followStatus, isLoading: isFollowStatusLoading } =
    useFollowStatus(animalId);
  const followMutation = useFollowAnimal();
  const unfollowMutation = useUnfollowAnimal();
  const [isPromptOpen, setIsPromptOpen] = useState(false);

  const isFollowing = isAuthenticated && (followStatus?.isFollowing ?? false);

  // Keep the status query separate from the follow/unfollow action lifecycle.
  const actionState: FollowActionState = followMutation.isPending
    ? { status: 'pending', action: 'follow' }
    : unfollowMutation.isPending
      ? { status: 'pending', action: 'unfollow' }
      : followMutation.isError
        ? { status: 'error', action: 'follow' }
        : unfollowMutation.isError
          ? { status: 'error', action: 'unfollow' }
          : { status: 'idle' };

  const handleFollow = () => {
    if (!isAuthenticated) {
      setIsPromptOpen(true);
      return;
    }

    // A previous error from the opposite action must not leak into this attempt.
    unfollowMutation.reset();
    followMutation.mutate(animalId);
  };

  const handleUnfollow = () => {
    followMutation.reset();
    unfollowMutation.mutate(animalId);
  };

  const handleSignUp = () => {
    setIsPromptOpen(false);
    navigate(routePaths.register);
  };

  return (
    <>
      <section className="border-border bg-card rounded-card-large border p-3 shadow-sm">
        <FollowButton
          isFollowing={isFollowing}
          isStatusLoading={isFollowStatusLoading}
          actionState={actionState}
          onFollow={handleFollow}
          onUnfollow={handleUnfollow}
        />
        <FollowerCount
          count={followStatus?.followerCount}
          isLoading={isFollowStatusLoading}
        />
      </section>
      <Dialog
        open={isPromptOpen}
        onOpenChange={setIsPromptOpen}
        title={t('rescueDetail.follow_signup_title')}
        description={t('rescueDetail.follow_signup_message')}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPromptOpen(false)}
            >
              {t('rescueDetail.follow_signup_dismiss')}
            </Button>
            <Button type="button" onClick={handleSignUp}>
              {t('rescueDetail.follow_signup_cta')}
            </Button>
          </>
        }
      />
    </>
  );
};
