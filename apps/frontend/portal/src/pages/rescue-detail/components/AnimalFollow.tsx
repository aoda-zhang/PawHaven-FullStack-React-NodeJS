import { Button, Dialog } from '@pawhaven/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { FollowButton } from './FollowButton';
import { FollowerCount } from './FollowerCount';

import { routePaths } from '@/app/router/routePaths';
import { useAnimalFollow } from '@/pages/rescue-detail/hooks/useAnimalFollow';

export const AnimalFollow = ({ animalId }: { animalId: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const follow = useAnimalFollow(animalId);
  const [isPromptOpen, setIsPromptOpen] = useState(false);

  const handleFollow = () => {
    if (follow.isUserError) {
      return;
    }

    if (!follow.isAuthenticated) {
      setIsPromptOpen(true);
      return;
    }

    follow.follow();
  };

  const handleSignUp = () => {
    setIsPromptOpen(false);
    navigate(routePaths.register);
  };

  return (
    <>
      <section className="border-border bg-card rounded-card-large border p-3 shadow-sm">
        <FollowButton
          isFollowing={follow.isFollowing}
          isLoading={follow.isLoading}
          isPending={follow.isPending}
          isError={follow.isError}
          errorKey={follow.errorKey}
          onRetry={follow.isUserError ? follow.retryCurrentUser : undefined}
          retryLabel={t('auth.retry')}
          onFollow={handleFollow}
          onUnfollow={follow.unfollow}
        />
        <FollowerCount
          count={follow.followerCount}
          isLoading={follow.isFollowStatusLoading}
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
