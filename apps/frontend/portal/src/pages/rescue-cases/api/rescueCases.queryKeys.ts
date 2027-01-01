const allRescueCasesQueryKey = ['rescueCases'] as const;

export const rescueCasesQueryKeys = {
  all: () => allRescueCasesQueryKey,
  list: (params?: Record<string, unknown>) =>
    [...allRescueCasesQueryKey, 'list', params] as const,
  detail: (id: string) =>
    [...allRescueCasesQueryKey, 'detail', id] as const,
};
