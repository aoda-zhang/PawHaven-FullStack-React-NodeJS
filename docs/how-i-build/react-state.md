# State in React

> This document defines where state lives and which API owns it.

## The four buckets

| Bucket | Tool | Owns | Persistence |
| --- | --- | --- | --- |
| **Global UI state** | Redux Toolkit + redux-persist | Cross-cutting UI state such as `isSysMaintain` | Explicit Redux whitelist |
| **Server state** | TanStack Query | API data, current authenticated user, bootstrap, rescue cases and reports | Only queries opting in with `meta.persist` |
| **Component state** | `useState` | Local toggles, dialogs and transient UI state | No |
| **Form state** | `react-hook-form` | Form values, validation and submission state | No |

There is no app-wide authentication Context. The shared Auth feature is the single owner of
authentication state and operations.

## Authentication state

The shared capability lives in
`apps/frontend/portal/src/shared/features/auth/api.ts` and exposes:

- `useUser()` — reads the current session through `GET /auth/me`; a successful user response
  represents an authenticated session and a `401` is represented as `null` (anonymous).
- `useLogin()` and `useRegister()` — execute the corresponding mutation and write the returned
  user into the current-user Query cache.
- `useLogout()` — executes logout and sets the current-user Query cache to `null`, so active observers receive the anonymous state.

The backend HttpOnly cookie is authoritative. The frontend does not maintain a second user snapshot
in Context, Redux or localStorage. Components and App/router composition consume the Auth feature's
hooks; the Auth feature itself does not own route redirects or navigation.

## Global UI state: Redux Toolkit + redux-persist

`apps/frontend/portal/src/app/store/` holds cross-cutting UI state such as
`global.isSysMaintain`.

```tsx
const { isSysMaintain } = useGlobalState();
```

Persistence uses an explicit whitelist in `persistReducers.ts`; do not persist the entire Redux tree.
Authentication state never enters Redux.

## Server state: TanStack Query

TanStack Query is configured by
`apps/frontend/portal/src/app/providers/QueryProvider.tsx`.

- **Queries**: current user, bootstrap data, rescue cases, home data and PDF guides.
- **Mutations**: login, logout, register, create report and follow/unfollow animal.
- **Authentication cache**: the shared Auth feature owns the stable current-user query key and
  updates that cache on authentication mutations.
- **Persistence**: opt-in per query with `meta.persist === true`; today bootstrap is persisted.
- **Query Key ownership**: each Page defines and maintains its own Query Keys next to its Query Options.
- **Cross-Page cache effects**: `app/query-invalidation/queryInvalidationPolicies.ts` coordinates workflows that affect multiple Pages. For example, successful animal reporting invalidates Home and Rescue Cases through their own Query Key factories. Session cleanup uses the same application-level policy boundary. Pages do not import one another's Query Keys, and there is no global `sharedQueryKeys` registry.

The application-level policy coordinates cache effects; it does not own or redefine the underlying Query Keys.

## Component and form state

- **Form values**: `react-hook-form` with shared Zod schemas and resolvers.
- **Dialogs and toggles**: `useState` inside the component that owns the interaction.
- **Page filters**: URL search params when the state should be navigable/shareable.

## What does not belong anywhere new

Do not introduce another global state library or another authentication Context. Each fact must have
one owner; consumers should read or mutate it through that owner's public API.

## Related documents

- `docs/context/frontend-development-patterns.md` — component rules, form patterns and query hooks.
- `docs/how-i-build/eslint-config.md` — lint rules that keep state-related code consistent.
- `docs/how-i-build/i18n.md` — UI language switching and persistence.
