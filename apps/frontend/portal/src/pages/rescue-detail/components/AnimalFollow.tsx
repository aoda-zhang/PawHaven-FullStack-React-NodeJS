import { Button, Dialog } from '@pawhaven/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  useFollowAnimal,
  useUnfollowAnimal,
} from '../api/rescueDetail.mutations';
import { useFollowStatus } from '../api/rescueDetail.queries';

import { FollowButton } from './FollowButton';
import { FollowerCount } from './FollowerCount';

import { routePaths } from '@/app/router/routePaths';
import { useUser } from '@/shared/features/auth/api';

export const AnimalFollow = ({ animalId }: { animalId: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    data: user,
    isLoading: isUserLoading,
    isError: isUserError,
    refetch: refetchCurrentUser,
  } = useUser();
  const { data: status, isLoading: isFollowStatusLoading } =
    useFollowStatus(animalId);
  const followMutation = useFollowAnimal();
  const unfollowMutation = useUnfollowAnimal();
  const [isPromptOpen, setIsPromptOpen] = useState(false);

  const isAuthenticated = !!user;
  const isFollowing = isAuthenticated && (status?.isFollowing ?? false);
  const isLoading = isUserLoading || isFollowStatusLoading || isUserError;
  const isPending = followMutation.isPending || unfollowMutation.isPending;
  const isError =
    isUserError || followMutation.isError || unfollowMutation.isError;
  let errorKey = 'rescueDetail.unfollow_error';

  if (isUserError) {
    errorKey = 'auth.current_user_check_failed';
  } else if (followMutation.isError) {
    errorKey = 'rescueDetail.follow_error';
  }

  const handleFollow = () => {
    if (isUserError) {
      return;
    }

    if (!isAuthenticated) {
      setIsPromptOpen(true);
      return;
    }

    followMutation.mutate(animalId);
  };

  const handleUnfollow = () => unfollowMutation.mutate(animalId);

  const handleSignUp = () => {
    setIsPromptOpen(false);
    navigate(routePaths.register);
  };

  return (
    <>
      <section className="border-border bg-card rounded-card-large border p-3 shadow-sm">
        <FollowButton
          animalId={animalId}
          isFollowing={isFollowing}
          isLoading={isLoading}
          isPending={isPending}
          isError={isError}
          errorKey={errorKey}
          onRetry={
            isUserError
              ? async () => {
                  await refetchCurrentUser();
                }
              : undefined
          }
          retryLabel={t('auth.retry')}
          onFollow={handleFollow}
          onUnfollow={handleUnfollow}
        />
        <FollowerCount
          count={status?.followerCount}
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
