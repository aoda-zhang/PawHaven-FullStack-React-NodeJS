import '@testing-library/jest-dom/vitest';

import type { AnimalFollowResult } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { followAnimal, unfollowAnimal } from '../api/rescueDetail.api';
import {
  useFollowAnimal,
  useUnfollowAnimal,
} from '../api/rescueDetail.mutations';
import { followStatusQueryOptions } from '../api/rescueDetail.queries';
import { rescueDetailQueryKeys } from '../api/rescueDetail.queryKeys';

import { authQueryKeys } from '@/features/auth/auth.queryKeys';

vi.mock('../api/rescueDetail.api', () => ({
  followAnimal: vi.fn(),
  unfollowAnimal: vi.fn(),
}));

const animalId = 'PAW-0001';

const followedResult: AnimalFollowResult = {
  animalId,
  isFollowing: true,
  followedAt: '2026-09-16T10:00:00.000Z',
  followerCount: 4,
};

const unfollowedResult: AnimalFollowResult = {
  animalId,
  isFollowing: false,
  followedAt: null,
  followerCount: 3,
};

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

describe('animalFollow mutations', () => {
  it('marks personalized follow status as auth-scoped while keeping detail data public', () => {
    expect(followStatusQueryOptions(animalId).meta).toMatchObject({
      authScoped: true,
    });
    expect(followStatusQueryOptions(animalId).queryKey).toEqual(
      rescueDetailQueryKeys.followStatus(animalId),
    );
  });

  beforeEach(() => {
    vi.mocked(followAnimal).mockReset();
    vi.mocked(unfollowAnimal).mockReset();
  });

  it('caches the returned status and follower count on follow without refetching', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.current(), { userId: 'user-1' });
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus(animalId),
      unfollowedResult,
    );
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    vi.mocked(followAnimal).mockResolvedValue(followedResult);

    const { result } = renderHook(() => useFollowAnimal(), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(animalId);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(vi.mocked(followAnimal).mock.calls[0]?.[0]).toBe(animalId);
    expect(
      queryClient.getQueryData(rescueDetailQueryKeys.followStatus(animalId)),
    ).toEqual(followedResult);
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('optimistically flips isFollowing before the follow request settles', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.current(), { userId: 'user-1' });
    let resolveFollow: ((value: AnimalFollowResult) => void) | undefined;
    vi.mocked(followAnimal).mockReturnValue(
      new Promise((resolve) => {
        resolveFollow = resolve;
      }),
    );
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus(animalId),
      unfollowedResult,
    );

    const { result } = renderHook(() => useFollowAnimal(), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(animalId);
    });

    await waitFor(() =>
      expect(
        queryClient.getQueryData(rescueDetailQueryKeys.followStatus(animalId)),
      ).toMatchObject({ isFollowing: true, followerCount: 4 }),
    );

    resolveFollow?.(followedResult);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it('caches the returned status and follower count on unfollow without refetching', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.current(), { userId: 'user-1' });
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus(animalId),
      followedResult,
    );
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    vi.mocked(unfollowAnimal).mockResolvedValue(unfollowedResult);

    const { result } = renderHook(() => useUnfollowAnimal(), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(animalId);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(vi.mocked(unfollowAnimal).mock.calls[0]?.[0]).toBe(animalId);
    expect(
      queryClient.getQueryData(rescueDetailQueryKeys.followStatus(animalId)),
    ).toEqual(unfollowedResult);
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('rolls back an optimistic follow when the request fails for the same user', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.current(), { userId: 'user-1' });
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus(animalId),
      unfollowedResult,
    );
    vi.mocked(followAnimal).mockRejectedValueOnce(new Error('Request failed'));

    const { result } = renderHook(() => useFollowAnimal(), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(animalId);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(
      queryClient.getQueryData(rescueDetailQueryKeys.followStatus(animalId)),
    ).toEqual(unfollowedResult);
  });

  it('does not restore a previous user follow result after logout', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(authQueryKeys.current(), { userId: 'user-1' });
    let resolveFollow: ((value: AnimalFollowResult) => void) | undefined;
    vi.mocked(followAnimal).mockReturnValue(
      new Promise((resolve) => {
        resolveFollow = resolve;
      }),
    );
    queryClient.setQueryData(
      rescueDetailQueryKeys.followStatus(animalId),
      unfollowedResult,
    );

    const { result } = renderHook(() => useFollowAnimal(), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(animalId);
    });

    await waitFor(() =>
      expect(
        queryClient.getQueryData(rescueDetailQueryKeys.followStatus(animalId)),
      ).toMatchObject({ isFollowing: true, followerCount: 4 }),
    );

    act(() => {
      queryClient.setQueryData(authQueryKeys.current(), null);
      queryClient.removeQueries({
        queryKey: rescueDetailQueryKeys.followStatus(animalId),
      });
      resolveFollow?.(followedResult);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(
      queryClient.getQueryState(rescueDetailQueryKeys.followStatus(animalId)),
    ).toBeUndefined();
  });
});
