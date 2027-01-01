export const authQueryKeys = {
  all: () => ['auth'] as const,
  current: () => [...authQueryKeys.all(), 'current'] as const,
};
