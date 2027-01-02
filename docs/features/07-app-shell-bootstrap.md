# Feature: App Shell & Bootstrap (`portal/src/app/layout`)

> **Status**: Implemented, partial · **Verified against**: `core-service/modules/bootstrap`, `portal/src/app/layout`, `portal/src/app/init`, `portal/src/app/router`
> **Feature docs**: [README](README.md) · **Sources**: [Frontend Architecture](../context/frontend-architecture.md) · [Backend Architecture](../context/backend-architecture.md) · [Frontend Patterns §2.1](../context/frontend-development-patterns.md#21-new-page)

**This is not a portal feature folder.** `app/layout/` renders the shell every page sits inside. The app-wide bootstrap API and query workflow live in
`shared/widgets/bootstrap/`; current-session state belongs to the shared Auth capability. One backend module feeds
the bootstrap widget. It is documented here because it is real, working code with its own collection
and endpoint, not because it is a page.

**Menus are config-driven; routes are not.** The frontend route tree is a static literal in
`router/router.tsx`. The blueprint's claim that "new features ship by adding config entries without
redeploying the frontend routing tree" is not true of this codebase.

## 1. Sections

`RootLayout.tsx` composes the shell around an `<Outlet />`.

### 1.1 Navigation

`RootLayoutMenu` / `RootLayoutSidebar`, rendered inside a sticky `header`
(`z-sticky bg-background/88 backdrop-blur-md`) — **but only when `!isAuthPage`**, and within that
only when `isMenuAvailable`. The auth routes set `handle: { isMenuAvailable: false,
isFooterAvailable: false }` and are excluded by path anyway, so both mechanisms suppress it.

Menu items come from `useBootstrapQuery({ userId, menuUpdateAt })` as `bootstrapData?.menus ?? []` — never from a constant. `RootLayout` reads the current user from the shared Auth query so the menu cache is scoped to the active user.

`useMenuVisibility` reads the current route's `handle` for the two flags, defaulting both to
`true`, and computes `isAuthPage` from a path list rather than from `handle`. So there are two
independent mechanisms for the same decision, and they happen to agree.

`useMenuNavigation` handles active-state highlighting against the current `pathname` and coordinates the logout action.

### 1.2 Maintenance banner

When `isSysMaintain` is true in the Redux global slice, a `NotificationBanner`
(`type: 'info'`, `variant: 'fill'`, `dismissible: false`) is pushed above the menu with the
`maintenance.mock_data_warning` message. This is the only place in the portal that acknowledges the
project's data is placeholder.

### 1.3 Outlet, error boundary, and footer

```tsx
<div className="flex min-h-dvh flex-col overflow-x-hidden">
  {!isAuthPage && <header>…</header>}
  <main
    className="flex flex-1 flex-col"
    inert={isNavigating}
    aria-busy={isNavigating}
  >
    <Suspense fallback={<Loading />}>
      <div className="flex-1 px-4 lg:px-28">
        <ErrorBoundary FallbackComponent={ContentFallback} key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </div>
      {isFooterAvailable && (
        <footer>
          <RootLayoutFooter />
        </footer>
      )}
    </Suspense>
  </main>
</div>
```

`Loading` from `@pawhaven/ui` is the shared loading indicator. It renders the full-screen animal animation by default; a compact local spinner is opt-in through
`type="local"` and uses the `text-primary` theme token. The indicator is
decorative, so loading context is communicated by the surrounding interface. It is reached in two ways:

- **Data suspension.** Pages read their primary data with `useSuspenseQuery`; a pending query
  suspends and the `Suspense` fallback paints `<Loading />` in place of the page content. The
  boundary sits inside `<main>` around the content and footer, so the header stays outside it and
  remains visible during page data loading.
- **Lazy route chunks.** The app mounts `<RouterProvider useTransitions={false} />`. With React
  Router's default transitions React keeps the current page on screen while the next route's chunk
  loads, so the fallback never paints. With transitions off, `useNavigation().state === 'loading'`
  exposes that window; `RootLayout` renders `{isNavigating && <Loading />}` beside `<Toast />` and
  sets `inert={isNavigating}` on `<main>` (plus `aria-busy={isNavigating}` on `<main>`), so the
  stale page cannot take focus while the header stays usable.

`RouteHydrateFallback` in `app/router/router.tsx` renders `<Loading />` while the router hydrates.

The `key={pathname}` remounts the boundary on every navigation, so a thrown loader error clears on
route change instead of sticking. `<ScrollRestoration />` and `<Toast />` sit at the shell level.

The footer lives inside the `Suspense` boundary so route content resolving cannot push it down the
page: with the footer outside the boundary it painted near the top of the document and was then
displaced by a full page of content, which is what the layout-shift audit attributed to it. The
`ErrorBoundary` stays inside `Suspense` and still wraps only the content, so an error view keeps
its footer. The shell is a `flex min-h-dvh flex-col` column with `main` as `flex-1`, which is what
makes the content wrapper's `flex-1` resolve: a short page pins the footer to the viewport bottom
instead of leaving it mid-page.

`RootLayoutFooter` renders when `isFooterAvailable`.

**The footer renders these links; several targets do not exist yet:**

| Link target          | Label key                                    | Status                                   |
| -------------------- | -------------------------------------------- | ---------------------------------------- |
| `/rescues`           | `footer.columns.platform.browse_rescues`     | **Dead** — real route is `/rescue-cases` |
| `/report-animal`     | `footer.columns.platform.report_animal`      | Live                                     |
| `/knowledge`         | `footer.columns.resources.knowledge_base`    | **Dead**                                 |
| `/stories`           | `footer.columns.resources.rescue_stories`    | **Dead**                                 |
| `/emergency`         | `footer.columns.resources.emergency_guide`   | **Dead**                                 |
| `/volunteer-network` | `footer.columns.community.volunteer_network` | **Dead**                                 |
| `/shelters`          | `footer.columns.community.partner_shelters`  | **Dead**                                 |
| `/share-story`       | `footer.columns.community.share_story`       | **Dead**                                 |
| `/about`             | `footer.columns.company.about_pawhaven`      | **Dead**                                 |
| `#`                  | `footer.columns.company.open_source`         | Inert                                    |
| `/privacy`           | `footer.columns.company.privacy_policy`      | **Dead**                                 |
| `/terms`             | `footer.columns.company.terms_of_service`    | **Dead**                                 |

`/rescues` is the notable one: a **near-miss typo** for the real `/rescue-cases`. All of them land
on `path: '*'` → `NotFound`. A `mailto:` link and social links are the only footer entries that
resolve.

Counting `/volunteer` from the two `StrayCTA` copies and `/adopt` + `/adopt/detail/:id` from
[Home](02-home.md), the portal links to **13 distinct dead paths** across shell, footer, and
homepage.

## 2. Boot Flow

```mermaid
flowchart TD
    A[App boots] --> B[RootLayout]
    B --> C{Auth page?}
    C -- yes --> Z[Skip Bootstrap query]
    C -- no --> D[useUser: GET /api/auth/me]
    D --> E{Current-user query resolved?}
    E -- no --> F[Wait for auth state]
    F --> D
    E -- yes --> G[useBootstrapQuery]
    G --> H[Query Key: bootstrap + userId + menuUpdateAt]
    H --> I[GET /api/core/bootstrap]
    I --> J[Controller reads claims.kind]
    J --> K[normalizeRoles: trim · lower-case<br/>dedupe · empty becomes guest]
    K --> L[role.findMany status=active<br/>key in roles]
    L --> M[rolePermission.findMany<br/>→ active permissions]
    M --> N[menu.findMany status=active<br/>to startsWith /]
    N --> O[Filter menus by menuPermissions]
    O --> P[applyAuthMenuFilter<br/>login item ↔ logout item]
    P --> Q[BootstrapData · menus + permission codes]
    Q --> R[Cache result under user-scoped key]
    R --> S[RootLayout renders nav]
```

Three behaviours here are easy to miss and worth stating outright:

- **A menu with no `MenuPermission` rows is visible to everyone.** `hasAccessByPermissions` returns
  `true` for an empty requirement list, so a menu is public by default and must be explicitly
  restricted.
- **Logging in rewrites the nav.** `applyAuthMenuFilter` finds any menu whose `classNames` contains
  `login`, discards it, and appends a synthetic
  `{ label: 'auth.logout', classNames: ['logout'], order: maxOrder + 1 }` entry pointing at the
  same `to`. An anonymous caller keeps the login entry. If no menu carries the `login` class name,
  nothing is swapped.
- **A signed-in user with `roles: []` is a guest for menu purposes.** `normalizeRoles` lower-cases
  and trims, drops empties, dedupes, and falls back to `['guest']` when nothing survives — which is
  every newly registered user, since registration writes `roles: []`.

The bootstrap endpoint resolves the caller from the HttpOnly cookie. Before requesting bootstrap data, `RootLayout` reads the current user through the shared Auth feature (`GET /auth/me`). That response includes `userId`; the Bootstrap Query Key is scoped by `{ userId, menuUpdateAt }`. A user switch therefore selects a different cache entry and fetches that user's menu instead of reusing the previous user's menu. The shell overrides the widget's default `staleTime: Infinity` with `staleTime: 0` (and disables focus refetch). Thus a cached menu is stale when its identity scope becomes active again, so changing users—including switching back to a previously seen user—triggers a fresh request. The query is not enabled until the current-user check has resolved, preventing an initial anonymous-menu request while authentication is still pending. `menuUpdateAt` is not tracked yet and is always empty.

`rootShouldRevalidate` re-runs the loader only when crossing between an auth page and a non-auth
page. Logging in from `/auth/login` therefore re-runs it; ordinary navigation does not.

## 3. Endpoints

| Method | Path                       | Policy            | Notes                          |
| ------ | -------------------------- | ----------------- | ------------------------------ |
| GET    | `/api/core/bootstrap`      | `@OptionalAuth()` | Menus + permissions for caller |
| POST   | `/api/core/bootstrap/menu` | authenticated     | Adds a `MenuItem`              |

The controller branches on `claims.kind`: an anonymous caller gets the unauthenticated menu set, an
authenticated caller gets menus filtered by their roles.

## 4. Data Model

`core-service` owns six RBAC-ish collections in MongoDB. Only the **menu** branch is wired up.

| Model             | Key fields                                                                       | Read by code                    |
| ----------------- | -------------------------------------------------------------------------------- | ------------------------------- |
| `Menu`            | `label` (unique), `to`, `classNames[]`, `order`, `status`, `version`, `tenantId` | Yes                             |
| `Role`            | `key` (unique), `name`, `status`                                                 | Yes — resolves roles            |
| `Permission`      | `code` (unique), `name`, `status`                                                | Yes — resolved through the join |
| `RolePermission`  | `roleId` + `permissionId`, unique pair                                           | Yes                             |
| `MenuPermission`  | `menuId` + `permissionId`, unique pair                                           | Yes — gates menu visibility     |
| `Route`           | `path`, `element` (unique), `handle` Json, `parentId` tree, `order`              | **No reader**                   |
| `RoutePermission` | `routeId` + `permissionId`                                                       | **No reader**                   |

The RBAC schema is a role→permission→resource chain. `Route` is a full model — self-referencing
`parentId`/`children` tree, a `handle` JSON blob, a unique `element` — and nothing in the codebase
queries it. Route-level authorisation is designed in the schema and absent from the implementation.

## 5. Routing

The 7 portal routes are literals in `router/router.tsx` and `routePaths.ts`:

| Path                       | Constant                      | Component         | `lazy:` | Guard                 |
| -------------------------- | ----------------------------- | ----------------- | ------- | --------------------- |
| `/`                        | `routePaths.home`             | `Home`            | No      | Public                |
| `/auth/login`              | `routePaths.login`            | `Login`           | No      | Public                |
| `/auth/register`           | `routePaths.register`         | `Register`        | No      | Public                |
| `/rescue/guides`           | `routePaths.rescueGuides`     | `RescueGuide`     | Yes     | Public                |
| `/rescue-cases`            | `routePaths.rescueCases`      | `RescueCasesPage` | Yes     | Public                |
| `/rescue/detail/:animalID` | `routePaths.rescueCaseDetail` | `RescueDetail`    | Yes     | Public                |
| `/report-animal`           | `routePaths.reportAnimal`     | `ReportAnimal`    | Yes     | Public                |
| `*`                        | —                             | `NotFound`        | —       | Public                |

Adding a route is a code change and a rebuild. `NotFound` is the landing point for all 13 dead
links in §1.3.

## 6. Frontend Files

The shell lives in `app/layout/` and composes the shared capabilities required to render the shell:
current-session state from `shared/features/auth/` and menu data from `shared/widgets/bootstrap/`.
Page-specific business data remains owned by the page that renders it.

| File                                                      | Role                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------ |
| `app/layout/RootLayout.tsx`                               | §1 — the shell, layout `Suspense`, lazy-chunk loading                    |
| `app/layout/RootLayoutMenu.tsx` / `RootLayoutSidebar.tsx` | §1.1 — server-driven nav                                                 |
| `app/layout/RootLayoutFooter.tsx`                         | §1.3 — 13 dead links                                                     |
| `app/layout/hooks/useMenuVisibility.ts`                   | The two `handle` flags + `isAuthPage`                                    |
| `app/layout/hooks/useMenuNavigation.ts`                   | Active-state highlighting and logout orchestration                       |
| `app/layout/menuClasses.ts`                               | Class-name mapping for menu rendering                                    |
| `app/layout/types.ts`                                     | `RouterInfoType`, `RouterHandle`                                         |
| `shared/widgets/bootstrap/bootstrap.api.ts`          | `GET /core/bootstrap`                                                    |
| `shared/widgets/bootstrap/bootstrap.queries.ts`   | `bootstrapQueryOptions(scope)` and query hooks                           |
| `shared/widgets/bootstrap/bootstrap.queryKeys.ts` | `BootstrapScope` + the key factory it keys by `{ userId, menuUpdateAt }` |
| `shared/widgets/bootstrap/index.ts`                      | Public bootstrap query API                                               |
| `shared/features/auth/api.ts`                             | `GET /auth/me` + current-user query and authentication mutations        |
| `app/layout/hooks/tests/useMenuNavigation.test.tsx`       | Menu navigation test                                                     |
| `app/layout/tests/RouteLoadingSuspense.test.tsx`          | Layout fallback with and without router transitions                      |

The request-level unauthenticated redirect lives in the app layer, not in the shared Auth feature.
`onAuthError` in the app's QueryClient redirects to login when an authenticated API request returns
`401` and the QueryCache error handler processes that failure. Queries that already have cached data
return before the global error handler runs, including failed background refetches; those failures do
not invoke `onAuthError` or show a global toast. This is not a route guard. No authenticated-only route is currently mounted: all current
pages are public, and `/report-animal` explicitly supports guest submissions. If a future page needs
a session, compose its guard at the router level using the shared current-user query. Login,
registration and logout use the shared Auth mutations. Session-dependent cache cleanup is coordinated by
`app/session/sessionLifecycle.ts`. Feature query keys remain owned by their respective features;
the app-level `clearSessionScopedQueries` workflow removes Bootstrap, Home, Rescue Cases and
Rescue Detail follow-status queries after login, registration or logout. A global authentication
`401` is handled by `handleUnauthorizedSession`, which cancels the current-user query, sets its
cache to `null`, and clears the same session-scoped data.

## 7. What Does Not Exist

- **No config-driven routes.** No component registry, no dynamic route construction from config, no
  lazy component mapping. `Route` and `RoutePermission` are unread models.
- **No authenticated route guard or `RequireRole` guard is currently mounted.** The permission
  machinery gates _menu visibility only_. `permissions` is returned to the client as codes and
  never enforced — a user who hides a menu item can still call the endpoint behind it. The app-level
  `401` handler is request-level recovery, not route-level access control; see
  [Frontend Patterns §2.1](../context/frontend-development-patterns.md#21-new-page).
- **No menu CRUD beyond create.** `POST /bootstrap/menu` is the only write; no update, no delete, no
  reorder, and **nothing in the portal calls it**.
- **No admin UI** for menus, routes, roles, or permissions.
- **No menu cache invalidation.** `globalMenuUpdateAt` is read as part of the query key but written
  by nothing, so there is no mechanism to invalidate a stale menu.
- **No tenant or version handling.** `Menu` carries `tenantId` and `version`; neither is read.
- **No i18n of labels server-side.** `label` is stored raw and the logout item's label is the
  literal key `auth.logout`, which the frontend translates.
- **No `NotFound` design worth the name** — it is the destination for 13 broken links.
- **No error, offline, or service-unavailable state** at the shell level beyond the router
  `ErrorBoundary`.

## 8. Related Docs

- [Auth](01-auth.md) — the roles this feature filters on
- [Home](02-home.md) — the other boot-time request
- [Frontend Patterns §2.1](../context/frontend-development-patterns.md#21-new-page) — App/router route-protection ownership
- [Frontend Architecture](../context/frontend-architecture.md) — how the shell fits
  into the route tree
