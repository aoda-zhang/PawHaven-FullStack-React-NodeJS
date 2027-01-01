/**
 * The query-cache keys that cross a slice boundary.
 *
 * A key belongs here only when something outside its owner must reach it. A2
 * forbids page-to-page imports, so the home and rescue-cases keys that
 * `report-animal` invalidates cannot live in those pages. The current-user
 * Auth transitions also invalidate the bootstrap cache, so its prefix and scoped
 * data key are exposed here as a cross-feature cache contract.
 *
 * Every other key stays in its owner's `api/<name>.queryKeys.ts`, which nests
 * its private keys under the base key it imports from here — so each cache
 * string exists exactly once and cannot drift between two declarations.
 *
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
