import {
  useFollowAnimal,
  useUnfollowAnimal,
} from '../api/rescueDetail.mutations';
import { useFollowStatus } from '../api/rescueDetail.queries';

import { useUser } from '@/shared/features/auth/api';

export const useAnimalFollow = (animalId: string) => {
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

  const isAuthenticated = Boolean(user);
  const isError =
    isUserError || followMutation.isError || unfollowMutation.isError;

  let errorKey = 'rescueDetail.unfollow_error';

  if (isUserError) {
    errorKey = 'auth.current_user_check_failed';
  } else if (followMutation.isError) {
    errorKey = 'rescueDetail.follow_error';
  }

  return {
    isAuthenticated,
    isUserError,
    isFollowing: isAuthenticated && (status?.isFollowing ?? false),
    isLoading: isUserLoading || isFollowStatusLoading || isUserError,
    isPending: followMutation.isPending || unfollowMutation.isPending,
    isError,
    errorKey,
    followerCount: status?.followerCount,
    isFollowStatusLoading,
    retryCurrentUser: () => {
      void refetchCurrentUser();
    },
    follow: () => {
      if (isAuthenticated && !isUserError) {
        followMutation.mutate(animalId);
      }
    },
    unfollow: () => {
      if (isAuthenticated && !isUserError) {
        unfollowMutation.mutate(animalId);
      }
    },
  };
};
