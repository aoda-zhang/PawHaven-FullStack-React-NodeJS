export const rescueDetailQueryKeys = {
  all: ['rescueDetail'] as const,
  detail: (id: string) => [...rescueDetailQueryKeys.all, 'detail', id] as const,
  followStatusRoot: () =>
    [...rescueDetailQueryKeys.all, 'followStatus'] as const,
  followStatus: (animalId: string) =>
    [...rescueDetailQueryKeys.followStatusRoot(), animalId] as const,
};
