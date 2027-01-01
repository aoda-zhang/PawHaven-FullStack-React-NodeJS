/**
 * The query-cache keys that cross a slice boundary.
 *
 * A key belongs here only when something outside its owner must reach it.
 * Invalidation is prefix-matched by TanStack Query, so invalidating
 * `sharedQueryKeys.home.all` also refreshes every key nested under it.
 */
export const sharedQueryKeys = {
  home: {
    all: () => ['home'] as const,
  },
  rescueCases: {
    all: () => ['rescueCases'] as const,
  },
} as const;
