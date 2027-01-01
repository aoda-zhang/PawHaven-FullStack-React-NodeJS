import { Button, Dialog } from '@pawhaven/ui';
import { useTranslation } from 'react-i18next';

import { FollowButton } from './FollowButton';
import { FollowerCount } from './FollowerCount';

import { useAnimalFollow } from '@/pages/rescue-detail/hooks/useAnimalFollow';

export const AnimalFollow = ({ animalId }: { animalId: string }) => {
  const { t } = useTranslation();
  const follow = useAnimalFollow(animalId);

  return (
    <>
      <section className="border-border bg-card rounded-card-large border p-3 shadow-sm">
        <FollowButton
          isFollowing={follow.isFollowing}
          isLoading={follow.isLoading}
          isPending={follow.isPending}
          isError={follow.isError}
          errorKey={follow.errorKey}
          onRetry={follow.retryCurrentUser}
          retryLabel={t('auth.retry')}
          onFollow={follow.handleFollow}
          onUnfollow={follow.handleUnfollow}
        />
        <FollowerCount
          count={follow.followerCount}
          isLoading={follow.isFollowStatusLoading}
        />
      </section>
      <Dialog
        open={follow.isPromptOpen}
        onOpenChange={follow.setPromptOpen}
        title={t('rescueDetail.follow_signup_title')}
        description={t('rescueDetail.follow_signup_message')}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => follow.setPromptOpen(false)}
            >
              {t('rescueDetail.follow_signup_dismiss')}
            </Button>
            <Button type="button" onClick={follow.handleSignUp}>
              {t('rescueDetail.follow_signup_cta')}
            </Button>
          </>
        }
      />
    </>
  );
};
