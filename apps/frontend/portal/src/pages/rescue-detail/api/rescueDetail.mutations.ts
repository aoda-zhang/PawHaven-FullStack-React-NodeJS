import type { AnimalFollowResult, AuthUser } from '@pawhaven/shared/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { followAnimal, unfollowAnimal } from './rescueDetail.api';
import { rescueDetailQueryKeys } from './rescueDetail.queryKeys';

import { authQueryKeys } from '@/features/auth/auth.queryKeys';

const useFollowStatusMutation = (
  mutationFn: (animalId: string) => Promise<AnimalFollowResult>,
  type: 'follow' | 'unfollow',
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['animalFollow', type],
    mutationFn,
    onMutate: async (animalId) => {
      const userId = queryClient.getQueryData<AuthUser | null>(
        authQueryKeys.current(),
      )?.userId;
      await queryClient.cancelQueries({
        queryKey: rescueDetailQueryKeys.followStatus(animalId),
      });
      const previous = queryClient.getQueryData<AnimalFollowResult>(
        rescueDetailQueryKeys.followStatus(animalId),
      );
      if (!userId) return { previous, userId };
      queryClient.setQueryData<AnimalFollowResult>(
        rescueDetailQueryKeys.followStatus(animalId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            isFollowing: type === 'follow',
            followerCount:
              type === 'follow' ? old.followerCount + 1 : old.followerCount - 1,
          };
        },
      );
      return { previous, userId };
    },
    onError: (_err, animalId, context) => {
      const currentUserId = queryClient.getQueryData<AuthUser | null>(
        authQueryKeys.current(),
      )?.userId;
      if (!context?.userId || context.userId !== currentUserId) return;
      if (
        !queryClient.getQueryState(rescueDetailQueryKeys.followStatus(animalId))
      ) {
        return;
      }
      if (context.previous) {
        queryClient.setQueryData(
          rescueDetailQueryKeys.followStatus(animalId),
          context.previous,
        );
      }
    },
    onSettled: (data, _err, animalId, context) => {
      const currentUserId = queryClient.getQueryData<AuthUser | null>(
        authQueryKeys.current(),
      )?.userId;
      if (context?.userId !== currentUserId || !context?.userId) return;
      if (
        !queryClient.getQueryState(rescueDetailQueryKeys.followStatus(animalId))
      ) {
        return;
      }
      if (data) {
        queryClient.setQueryData(
          rescueDetailQueryKeys.followStatus(animalId),
          data,
        );
      }
    },
  });
};

export const useFollowAnimal = () =>
  useFollowStatusMutation(followAnimal, 'follow');

export const useUnfollowAnimal = () =>
  useFollowStatusMutation(unfollowAnimal, 'unfollow');
