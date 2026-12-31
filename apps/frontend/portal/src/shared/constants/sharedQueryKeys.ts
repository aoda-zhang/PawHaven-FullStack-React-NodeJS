/**
 * Query-cache keys shared across feature boundaries.
 *
 * The current-user query is keyed by the authenticated session, not by a
 * client-provided user id. The backend cookie is the identity authority.
 */
export const sharedQueryKeys = {
  auth: {
    all: () => ['auth'] as const,
    currentUser: () => [...sharedQueryKeys.auth.all(), 'current'] as const,
  },
  home: {
    all: () => ['home'] as const,
  },
  rescueCases: {
    all: () => ['rescueCases'] as const,
  },
} as const;
