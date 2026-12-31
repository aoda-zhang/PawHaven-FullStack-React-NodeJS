# State in React

> This document defines where state lives and which layer owns each transition.

## State ownership

| Bucket | Owner | Examples | Persistence |
| --- | --- | --- | --- |
| App-wide client state | `GlobalProvider` + `useGlobalContext()` | Current user and derived authentication status | Reconstructed from the backend session |
| UI language | `I18nProvider` / i18next | Active locale | Managed by i18next |
| Global UI state | Redux Toolkit + `redux-persist` | `isSysMaintain` | localStorage |
| Server state | TanStack Query | Current user, bootstrap, rescue cases, reports | Only queries opting in with `meta.persist` |
| Feature operations | Feature mutation hooks | Login, register, logout, follow/unfollow | Not persisted |
| Component state | `useState` + `react-hook-form` | Form values, toggles, local loading | No |

## App context: `GlobalProvider`

`GlobalProvider` is mounted inside `QueryProvider` and exposes the globally relevant user state:

- `userInfo` — current `AuthUser` returned by `GET /auth/me`, or `null` for an anonymous session.
- `authStatus` — `checking`, `authenticated`, `anonymous`, or `unavailable`.
- `isAuthenticated` — derived from the validated current-user query.

The context does not own a second copy of the user record. TanStack Query is the only frontend cache for this server-owned data; the context is a convenient read interface for components.

The browser does not restore identity from localStorage. On startup, `GET /auth/me` asks the backend to validate its HttpOnly session cookie. The legacy `userInfo` localStorage entry is removed during migration and is never used to authorize UI or API access.

A 401 from `/auth/me` is a normal anonymous result. A network or server failure is `unavailable`, not `anonymous`. Protected routes wait for the same current-user query and redirect only when it resolves to `null`.

## Authentication operations

Login, register, and logout are feature operations, not global context state:

- `useLogin` is called by the Login page.
- `useRegister` is called by the Register page.
- `useLogout` is called by the menu action.

These hooks live in `pages/auth/api/auth.mutations.ts`. On successful login or registration, the returned user is written to the shared current-user query. On logout, the current-user cache is set to `null` and user-scoped caches are cleared.

Do not add these mutations to `GlobalContext`. Components that perform an operation should use its feature hook and own its pending/error UI.

## Current-user query

`apps/frontend/portal/src/app/init/currentUser.ts` owns the `GET /auth/me` query.

Its key is stable and session-scoped:

```ts
['auth', 'current']
```

Do not include a browser-provided `userId` in this key. The browser cookie and backend validation determine identity. The query is not persisted; it is revalidated after a page reload.

## Global UI state: Redux Toolkit + redux-persist

`apps/frontend/portal/src/app/store/` currently holds the system-maintenance flag:

- `global.isSysMaintain` — read by `RootLayout`.

Persistence uses a whitelist and does not persist the entire Redux tree.

## UI language

The portal mounts `I18nProvider` once in `AppProvider`. Components read the active locale through `useTranslation()`; language switching is handled by i18next. Do not mirror the locale into another context or Redux slice.

## Server state: TanStack Query

TanStack Query owns API data and mutations. Only queries explicitly marked `meta.persist === true` are persisted by `PersistQueryClientProvider`; current-user identity is intentionally excluded.

The shared QueryClient error handler handles unexpected API errors. The current-user query handles 401 locally as an anonymous result so an unauthenticated visitor is not redirected merely for opening a public page.

## Component state

- Form values: `react-hook-form` with Zod resolvers.
- Toggles, modals, and local loading: `useState` in the component that needs them.
- Page-specific filters: URL search params.

Do not introduce another state library unless a concrete requirement cannot be served by these ownership boundaries.
