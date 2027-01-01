export const rescueCasesQueryKeys = {
  all: () => ['rescueCases'] as const,
  list: (params?: Record<string, unknown>) =>
    [...rescueCasesQueryKeys.all(), 'list', params] as const,
  detail: (id: string) =>
    [...rescueCasesQueryKeys.all(), 'detail', id] as const,
};
