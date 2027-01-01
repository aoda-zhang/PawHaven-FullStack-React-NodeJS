# State in React

> This document covers **where each piece of state lives** and **which API touches it**. It is not a
> Redux tutorial or a TanStack Query tutorial — those live in their own docs. This is the decision
> map: when you add state, which bucket does it go in?

## The four buckets

| Bucket              | Tool                                              | Owns                                                                      | Survives refresh?                              |
| ------------------- | ------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------- |
| **App context**     | `GlobalProvider` + `useGlobalContext()` (Context) | `userInfo`, `authStatus`, `isAuthenticated`, active `language` | No (session from `/auth/me`; language owned by i18next) |
| **Global UI state** | Redux Toolkit + `redux-persist`                   | `isSysMaintain`                                                           | Yes (`localStorage`)                           |
| **Server state**    | TanStack Query (`useQuery`, `useMutation`)        | API data, bootstrap, rescue cases, reports                                | Only queries marked `meta.persist` (bootstrap) |
| **Component state** | `useState` + `react-hook-form`                    | Form values, toggles, local loading                                       | No                                             |

## App context: `GlobalProvider` / `useGlobalContext()`

The app-wide read model lives in `apps/frontend/portal/src/app/providers/GlobalProvider.tsx`, exposed
through `useGlobalContext()`. It provides the current user, resolved authentication status, and a
read-through language facade over i18next:

```tsx
const { userInfo, authStatus, isAuthenticated, language, changeLanguage } =
  useGlobalContext();
```

### What it owns

- `userInfo` — the backend-validated `AuthUser` returned by `GET /auth/me`; no user identity is
  read from localStorage.
- `authStatus` — `checking`, `authenticated`, `anonymous`, or `unavailable`. A 401 from `/auth/me`
  is a valid anonymous result; network and server failures remain `unavailable`.
- `isAuthenticated` — derived from `authStatus`, never from a client-side identity hint.
- `language` and `changeLanguage` — a read-through facade over i18next. The provider owns no duplicate
  locale state; i18next remains the source of truth.
- Login, registration and logout are not context actions. They remain feature mutation hooks under
  `pages/auth/api/auth.mutations.ts`.

The current-user query retries transient network, 408, 429 and 5xx failures a bounded number of times,
and refetches on reconnect or window focus.

### Why Context, not Redux

These facts are **broadly shared** (header, footer, every page), **low-frequency** (the user changes
once per session), and **read consistently** by unrelated components. Context reads are direct and
re-render only the components that call `useGlobalContext()`. Writing them into Redux added a
dispatch, a selector and a persisted serialisation layer for values that were read once and written
once.

### Where it is mounted

`GlobalProvider` sits in `apps/frontend/portal/src/app/providers/AppProvider.tsx`, inside
`I18nProvider` and inside `QueryProvider` (auth mutations remain in the auth page slice):

```tsx
export const AppProvider = ({ children }) => (
  <ErrorBoundary FallbackComponent={SystemErrorFallback}>
    <I18nProvider loadingFallback={<Loading />}>
      <StoreProvider>
        <QueryProvider>
          <GlobalProvider>
            ← global read model
            <QueryErrorBoundary>{children}</QueryErrorBoundary>
          </GlobalProvider>
        </QueryProvider>
      </StoreProvider>
    </I18nProvider>
  </ErrorBoundary>
);
```

## Global UI state: Redux Toolkit + `redux-persist`

`apps/frontend/portal/src/app/store/` now holds a single flag:

- `global.isSysMaintain` — system-maintenance flag, read by `RootLayout`

The signed-in user and active language are not here. The session is reconstructed from the backend
query; i18next remains the language source of truth. Redux remains
because the flag is read by the shell rather than by a page, and a second cross-cutting flag should
not need a new state tool.

Persistence is via `redux-persist` with a **whitelist**: only `global` is persisted, never the whole
tree:

```js
export const persistConfig = {
  key: reducerNames.root,
  storage, // localStorage
  whitelist: ['global'], // isSysMaintain only
};
```

### How to read / write

```tsx
// read
const { isSysMaintain } = useGlobalState();
```

### What does NOT go here

Server data, form values, page filters, and component toggles never touch Redux. If a piece of state
is read by fewer than three unrelated components, or changes more than once per session, it does not
belong in the global store.

## Server state: TanStack Query

`useQuery`, `useMutation`, `queryClient` — owned by `QueryProvider`
(`apps/frontend/portal/src/app/providers/QueryProvider.tsx`).

- **Queries**: current user, bootstrap data, rescue cases, home data, PDF guides
- **Mutations**: login, logout, register, create report, follow/unfollow animal
- **Error handling**: `MutationCache.onError` → `handleError` → `showErrorToast` with
  `errorMessage.<CODE>` i18n keys; `401` triggers `onAuthError` → redirect to login

Server state is persisted only for queries that opt in with `meta.persist === true` — today that is
`bootstrap`, stored through `PersistQueryClientProvider` (localStorage, 24 h max age). Every other query is re-fetched on refresh; only the Redux-held `isSysMaintain` flag survives from
client state.

## Component state: `useState` + `react-hook-form`

- **Form values**: `react-hook-form` with Zod resolvers, owned by the form component
- **Toggles / modals / local loading**: `useState` inside the component that needs it
- **Page-specific filters**: URL search params (`useSearchParams`), not state

## What does not belong anywhere new

If you are tempted to add a fifth state tool (Zustand, Jotai, another Redux slice), stop. The four
buckets above cover every state need in this codebase. Adding a fifth tool means two ways to read the
same thing, and the next contributor will not know which one to use.

## Related documents

- `docs/context/frontend-development-patterns.md` — component rules, form patterns, mutation hooks
- `docs/how-i-build/eslint-config.md` — the lint rules that keep state-related code consistent
- `docs/how-i-build/i18n.md` — how the UI language is switched and persisted
- `libs/eslint-config/web.js` — the React + TanStack Query ESLint rules
