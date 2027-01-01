const rescueCasesRoot = ['rescueCases'] as const;

export const rescueCasesQueryKeys = {
  all: () => rescueCasesRoot,
  list: (params?: Record<string, unknown>) =>
    [...rescueCasesRoot, 'list', params] as const,
  detail: (id: string) =>
    [...rescueCasesRoot, 'detail', id] as const,
};
