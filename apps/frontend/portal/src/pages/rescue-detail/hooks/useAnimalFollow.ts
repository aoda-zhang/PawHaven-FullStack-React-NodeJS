import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useFollowAnimal,
  useUnfollowAnimal,
} from '../api/rescueDetail.mutations';
import { useFollowStatus } from '../api/rescueDetail.queries';

import { routePaths } from '@/app/router/routePaths';
import { useUser } from '@/shared/features/auth/api';

export const useAnimalFollow = (animalId: string) => {
  const navigate = useNavigate();
  const [isPromptOpen, setPromptOpen] = useState(false);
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

  const handleFollow = () => {
    if (isUserError) {
      return;
    }

    if (!isAuthenticated) {
      setPromptOpen(true);
      return;
    }

    followMutation.mutate(animalId);
  };

  const handleUnfollow = () => {
    if (isAuthenticated && !isUserError) {
      unfollowMutation.mutate(animalId);
    }
  };

  return {
    isAuthenticated,
    isFollowing: isAuthenticated && (status?.isFollowing ?? false),
    isLoading: isUserLoading || isFollowStatusLoading || isUserError,
    isPending: followMutation.isPending || unfollowMutation.isPending,
    isError,
    errorKey,
    followerCount: status?.followerCount,
    isFollowStatusLoading,
    isPromptOpen,
    setPromptOpen,
    handleFollow,
    handleUnfollow,
    handleSignUp: () => {
      setPromptOpen(false);
      navigate(routePaths.register);
    },
    retryCurrentUser: isUserError
      ? () => {
          void refetchCurrentUser();
        }
      : undefined,
  };
};
