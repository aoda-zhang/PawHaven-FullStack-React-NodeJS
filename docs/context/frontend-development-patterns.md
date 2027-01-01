# PawHaven — Frontend Development Patterns

> **This document answers one question: what a change to this frontend must look like.**
> For what each unit owns and which way the dependencies run, read
> [Frontend Architecture](frontend-architecture.md) — §1 for the units, §2 for the direction. Every path
> below is a locator; the code at that path is the authority.

---

## 1. The shape of every change

1. **Narrow.** Touch only what the request needs. Exploring is free; extending the change is not.
2. **Semantics over comments.** Intent lives in names, types, and structure. Before writing a comment,
   ask whether well-named code says it better; if it does, do not write the comment. A comment earns its
   place only when the reason cannot be expressed in code, and then it states why, never what.
3. **One owner per fact.** A schema, a constant, a type, a token has exactly one home. Point at it; do
   not copy it.
4. **Gate-clean.** Every claim you make is checked by a command you can name and show output from.

## 2. Recipes

### 2.1 New page

The app layer is `src/app/` and owns application composition and runtime. It composes the Page and
Feature layers; `layout/` renders what it is given and fetches nothing: no `apiClient`, no query, no
mutation. `providers/` composes the runtime, `router/` holds the URL table and composes the routes,
and `store/` holds Redux. Cross-page capabilities such as authentication and bootstrap data live in
`features/<capability>/`, not in App or Shared.

A page slice is `pages/<slice>/`: `route.tsx` exports the routes, `index.tsx` is the page container,
and `api/`, `components/` and `tests/` sit beside them. A slice adds `types.ts`, `constants.ts` or
`utils/` only when it needs one. A slice with more than one route nests its containers in sub-folders;
`auth` holds `login/` and `register/`.

`components/` holds views. No `useQuery`, `useMutation` or Redux hook in a view — the owning hook lives
in the container above it, which is `index.tsx` or a component that is itself the container for its
children. Form-local `useState` and `react-hook-form` context reads are a view's own business.

1. Create `pages/<kebab-name>/` with `route.tsx` and `index.tsx`.
2. Add every URL to `app/router/routePaths.ts`; reference the constant, never a literal.
3. Export the route from `route.tsx`; the shell in `app/router/router.tsx` composes it.
4. Code-split with route-level `lazy:`; the page component is the lazy import.
5. Fetch page data through the slice's query hooks (see §2.2).
6. Add the route to the authenticated parent only if it needs a session.

Page loading is owned by the shell. A page's primary data comes from `useSuspenseQuery`, and
`RootLayout` wraps the page content inside `<main>` in one `<Suspense fallback={<Loading />}>`, so
a suspended query paints the single full-screen `Loading` while the header stays outside the
boundary and visible. The app mounts
`<RouterProvider useTransitions={false} />`: React Router otherwise wraps navigations in
`startTransition`, React keeps the current page on screen, and the fallback never paints. The
lazy-chunk phase uses `useNavigation().state === 'loading'` to show the same `Loading` and mark
only `<main>` inert; the header remains usable. Do not add a page-level skeleton or query `meta`.

### 2.2 Requesting data

| File                  | Owns                      | Rule                                                                |
| --------------------- | ------------------------- | ------------------------------------------------------------------- |
| `<name>.api.ts`       | raw endpoint request functions | the only place a page or Feature owns endpoint request calls       |
| `<name>.queries.ts`   | canonical query options   | one `queryOptions` factory per read; key factory decides cache identity |
| `<name>.queryKeys.ts` | the key factory           | no string literals outside it; private keys nest under the base key |
| `<name>.mutations.ts` | write hooks               | document and test the cache contract: set, update, invalidate, cancel or remove |

- The configured Portal API client lives in `src/shared/lib/api-client/apiClient.ts`. Page and Feature `*.api.ts` files own endpoint request functions; shared infrastructure may use the client only for genuinely cross-cutting requests. The generic `uploadFiles` helper stays beside the client.
- The client unwraps the success envelope; a caller receives the payload, not the envelope. For JSON responses, request `unknown` at the transport boundary and parse with the owning shared Zod schema; typed generics alone do not validate runtime data.
- Errors arrive already normalized, carrying `traceId`. Display it on error surfaces.
- `frontend-core` normalizes a `401` to `httpRequestErrors.AUTH`. The portal decides what happens:
  `onAuthError` in `app/providers/queryClient.ts` replaces the location, and `AuthenticatedLayout`
  in `app/router/guards/AuthenticatedLayout.tsx` renders a `<Navigate>` to the login page. Do not re-implement either.
- `download`/`postBlob` responses bypass the envelope; binary payloads are intentionally not Zod-parsed.
- Each read has one canonical `queryOptions` factory in its owning `*.queries.ts`. Components, loaders and App composition reuse it with `useQuery` / `useSuspenseQuery`; do not add a wrapper that only renames TanStack Query APIs.
- Mark user-specific cached data with `meta.authScoped = true`. Auth session transitions cancel and remove only those queries through metadata predicates; public Home and Rescue Cases data must survive login/logout.
- Query retry policy follows error classification and data lifecycle. Retry transient network, timeout, rate-limit and server failures only; do not retry validation errors, authorization outcomes or arbitrary status-less exceptions.
- A key belongs in `src/shared/constants/sharedQueryKeys.ts` only when something outside its owner must
  reach it — `sharedQueryKeys.rescueCases.all()` and `sharedQueryKeys.home.all()`, because
  `report-animal` invalidates public data owned by those Pages. Every other key stays with its owner.
- Server state never enters Redux.
- Page-primary reads use `useSuspenseQuery` with their canonical options; the layout `Suspense` fallback owns their loading UI, so
  no query carries a loading `meta` and no page renders a skeleton. The lazy-route chunk window is
  the only other loading phase, driven by `useNavigation().state === 'loading'` in `RootLayout`.

### 2.3 Form

1. The schema is the contract and lives in `packages/shared/types/`. Both sides validate with it.
   Schema messages are i18n keys, never sentences.
2. `react-hook-form` + `useZodResolver` from `@pawhaven/frontend-core`; the resolver takes the shared
   schema directly and translates its message keys. Report-animal is the outstanding migration: it
   still passes `createReportAnimalFormSchema(messages)` to `zodResolver` directly.
3. Compose fields from `@pawhaven/ui/form`; do not write a new input primitive for a one-off.
4. Submit through a mutation; keep the payload in the schema's shape, not a hand-built object.
5. Photo and file inputs convert to data URLs in the slice's `utils/`, never in a component.

### 2.4 Component

| Situation                                                                                                                | Home                                                                        |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Used by one page slice                                                                                                   | that slice's `components/`                                                  |
| Generic, business-agnostic UI primitives reused across front-end places                                                  | `packages/ui`                                                               |
| Portal-specific presentation reused by multiple Portal pages                                                              | `apps/frontend/portal/src/shared/components/<domain>/`                      |
| Shell chrome and error surfaces — brand, language selector, image upload, not-found, system error, router error fallback | `packages/frontend-core/src/components/`                                    |
| Shared logic and hooks — date formatting, locale, storage, query defaults                                                | `packages/frontend-core/src/utils/` and `packages/frontend-core/src/hooks/` |
| Portal-only shared code                                                                                                  | `apps/frontend/portal/src/shared/`                                          |
| Cross-page Portal business capability with its own workflow, API or model                                                  | `apps/frontend/portal/src/features/<capability>/`                            |
| Environment config                                                                                                       | `src/config/`                                                               |

Before moving a component into a package, remove its app dependencies: pass resolved hook state and
literal values as props, and pass render slots (`footer?: ReactNode`). A package must never import from
`apps/`.

#### Portal Feature and Shared component

Use `packages/ui` for generic, business-agnostic UI primitives. When Portal-specific presentation is
reused by multiple Portal pages, place it in `src/shared/components/<domain>/`. Keep it
presentation-only: the owning Page or Feature supplies data and callbacks as props; Shared components
do not own business workflows or server-state queries.

Use `src/features/<capability>/` when a cross-page business capability owns its workflow, API, model,
queries, mutations or business hooks. Auth, bootstrap and guide-PDF workflows are Features. Keep files
flat by default; add `components/`, `hooks/` or `tests/` only when grouping improves ownership or
navigation. A capability used by only one page remains in that page slice. Do not create
`src/modules/` or move page-owned code into a Feature merely to avoid a directory.

Pages may compose Features and Shared components. Features may depend on Shared and workspace
packages, but not on App or Pages; Feature-to-Feature value imports are forbidden. Shared must not
depend on App, Pages or Features. Cross-feature orchestration belongs in a Page or App.

### 2.5 Token or style

1. A new raw value → `packages/design-system/src/tokens/`.
2. A new semantic role → `theme.css`, mapped onto a primitive.
3. A repeated component pattern → `utilities.css` as an `@utility`.
4. Consume it as a Tailwind semantic utility; merge conflicting classes with `cn()`, which
   `@pawhaven/ui` owns.
5. Class order is Prettier's job — do not hand-sort.

Forbidden in component class names: raw hex, a raw Tailwind palette name (`text-gray-500`), any direct
CSS-variable reference inside a Tailwind arbitrary value (`min-h-[var(--size-hero-height)]`), `px`
inside an arbitrary value, and `style={{}}` for a static value. Expose reusable values through a
semantic `@theme` token or a project `@utility`, then consume the generated utility class. CSS-variable
references remain valid inside design-system CSS and genuinely dynamic inline-style values. `pnpm
token-check` enforces the class-name restriction.

### 2.6 Locale key

1. Add it to the slice's namespace file in **all three** languages in the same change —
   `en-US`, `zh-CN`, `de-DE`. A key present in one and missing in another is a defect.
2. The top-level key is `camelCase` and equals the filename (`rescueCases.json` holds the top-level
   key `rescueCases`). Group segments below it are `camelCase`, leaves are `snake_case`, and
   `errorMessage.<CODE>` leaves are `UPPER_SNAKE_CASE` because they mirror server codes.
3. Store the **key** in constants and option arrays and translate at render. Never store a rendered
   translation — it makes the stored value depend on the submitter's locale.
4. Read it through `useTranslation`/`t()`; a slice does not import `@pawhaven/i18n` directly.
5. A new language is a new folder plus an entry in `supportedLngs.js`.
6. A schema message key must exist in all three locales. Copy is static for now; interpolation is
   deferred and will be revisited with the schema issue. `pnpm check:i18n` also scans
   `packages/shared/types` and fails when a schema key is missing.
7. Official-resolver limitation: schema-level issues (`refine` without `path`) surface under an empty
   error key and are not rendered by `FormInput`; keep refinements field-scoped or attach `path`.

### 2.7 Test

- Vitest 4 + `@testing-library/react`; jsdom is already configured.
- Location: a page slice has exactly one `tests/` directory, directly under `pages/<slice>/`, and every
  test file sits flat inside it. No `api/tests/`, no nested directory. `*.test.ts(x)`.
- A component test asserts what a user can observe. A bug's reproduction must fail before the fix and
  pass after it, on the same surface.
- Do not restate the implementation in a test.

### 2.8 When the change belongs in a package

A change graduates out of a page slice when a second consumer needs it, or when it encodes a rule that
must hold for everyone. Before it moves: no app imports, its own tests, and its place in the dependency
direction ([Frontend Architecture](frontend-architecture.md) §2).

## 3. State access

- Typed Redux hooks only: `useReduxDispatch`, `useReduxSelector` from `@/app/store/reduxHooks`. Raw
  `useDispatch`/`useSelector` outside that file is a defect.
- `useGlobalState` from `@/app/store/globalReducer` is the per-slice convenience hook.
- `useGlobalContext` from `@/app/providers/GlobalProvider` exposes the signed-in user, derived auth status,
  and active UI language. The language value and `changeLanguage` delegate to i18next; i18next remains
  the source of truth. Do not mirror these values into Redux. Theme state is not implemented in the
  current Portal runtime; do not introduce a second theme source as part of an unrelated change.
- `store.getState()` appears in loaders, never in a component.
- Query cache persistence is opt-in per query with `meta.persist = true`; the default keeps nothing on
  disk.
- Query cache persistence and Redux persistence are different systems — the whitelist in
  `persistReducers.ts` decides Redux, nothing decides Query.

## 4. Types

| Situation                   | Home                                     | Import                   |
| --------------------------- | ---------------------------------------- | ------------------------ |
| Used in more than one place | `packages/shared/types/<Name>.schema.ts` | `@pawhaven/shared/types` |
| Used by exactly one slice   | `pages/<slice>/types.ts`                 | relative                 |

- Zod is the source of truth; the TS type is `z.infer` of the schema. Read enum members off the schema
  instead of repeating the literal union.
- Banned: `any`, an `as` cast that silences an error, `!`, and the `enum` keyword.
- React 19: `forwardRef` is obsolete — a function component takes `ref` implicitly; declare
  `ref?: Ref<T>` in props.
- A type in `frontend-core` is app infrastructure, never a domain contract.

## 5. Boundaries while coding

- No Page slice imports another Page slice. Reusable Portal presentation belongs in
  `src/shared/components/<domain>/`; a cross-page business capability belongs in
  `src/features/<capability>/`.
- The A2 architecture check has no exceptions. Do not add cross-page imports to an allowlist.
- No package imports from `apps/`. No app imports from another app.

## 6. Hand off

| Check                  | Command                                    | Scope                                                                                                       |
| ---------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Types                  | `pnpm --filter @pawhaven/portal typecheck` | the app and its imports                                                                                     |
| Lint and format        | `pnpm lint`                                | turbo across workspaces; the portal extends `@pawhaven/eslint-config/web` and has no lint script of its own |
| Tests                  | `pnpm --filter @pawhaven/portal test`      | the app; packages carry their own                                                                           |
| Styling                | `pnpm token-check`                         | hardcoded colours, bypasses, `style={{}}`                                                                   |
| Boundaries             | `pnpm architecture-check`                  | A1–A5                                                                                                       |
| Documentation links    | `pnpm check:links`                         | every relative link resolves                                                                                |
| Shared package changed | `pnpm build:libs`                          | downstream apps consume `dist`/`build`, not source — run it before portal typecheck or test                 |

Report what you checked and what you deliberately left alone. Name the command and its output for every
claim; a plausible summary is not a pass.

## 7. Related

- [Frontend Architecture](frontend-architecture.md) — what each unit owns, and which direction the
  dependencies run.
