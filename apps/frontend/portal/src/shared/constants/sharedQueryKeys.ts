/**
 * The query-cache keys that cross a slice boundary.
 *
 * A key belongs here only when something outside its owner must reach it. A2
 * forbids page-to-page imports, so the home and rescue-cases keys that
 * `report-animal` invalidates cannot live in those pages. Auth transitions also
 * invalidate bootstrap data, so its prefix and scoped key are exposed here as a
 * cross-feature cache contract.
 *
 * Feature- and Page-owned keys stay in their owner's `<name>.queryKeys.ts`.
 * Shared contains only prefixes that another slice must invalidate, so each
 * cross-slice cache string has one source of truth.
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
