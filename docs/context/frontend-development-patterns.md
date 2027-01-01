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

The app layer is `src/app/` in five segments. `init/` coordinates application startup; current-session
state and authentication operations belong in `shared/features/auth/`. App/router consumers use that
capability for route decisions and redirects. Application bootstrap data is an app-wide capability in
`shared/widgets/bootstrap/`. `layout/` composes the shell and may consume shared Auth and Bootstrap
queries needed to render shell-level state such as the current-user menu; it must not fetch
page-specific business data or call `apiClient` directly. `providers/` composes the runtime,
`router/` holds the URL table and composes the routes, and `store/` holds Redux.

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
| `<name>.api.ts`       | the raw request functions | the only place a page slice touches `apiClient`                     |
| `<name>.queries.ts`   | read hooks                | one per read; key factory decides cache identity                    |
| `<name>.queryKeys.ts` | the key factory           | no string literals outside it; private keys nest under the base key |
| `<name>.mutations.ts` | write hooks               | on success write the query or invalidate it — never leave both      |

The table above describes the common page-slice convention. It is not a mandatory file split for every
shared capability. For `shared/features/<capability>/`, group related code around the capability's
workflow: keep a request function beside its Query options/hook or Mutation when those pieces form one
operation. Do not mechanically create separate API, Query, Query Key and Mutation files. The Auth
feature follows the Next.js Auth pattern from Bulletproof React: `api.ts` owns the request functions,
the stable current-user key and Query options, and the login/register/logout mutations. Split the file
only when its size or responsibilities make a real boundary necessary.

- `apiClient` is reached from page `*.api.ts` files and shared capability modules that own requests.
  Nothing else imports it.
- The client unwraps the success envelope; a caller receives the payload, not the envelope.
- Errors arrive already normalized, carrying `traceId`. Display it on error surfaces.
- The global QueryCache/MutationCache handler shows API failures as toast notifications by default. `QueryCache.onError` returns before invoking global handlers when the query already has cached data, including after a failed background refetch; in that case neither `onAuthError` nor a toast runs. `meta.suppressGlobalToast = true` suppresses only the toast when error handling runs; it does not change that cached-data early return. Mutation errors are handled through `MutationCache` and do not use this query-cache shortcut. Do not render the same failure both inline and as a global toast.
- Authentication state is server state: the shared Auth feature owns the current-user query and
  login/register/logout mutations. App/router composition decides which routes require a user and
  what unauthenticated navigation should do; the Auth feature does not import or control the router.
- `download`/`postBlob` responses bypass the envelope; nothing to unwrap.
- Query Keys stay with the Page or shared capability that owns the corresponding query. Cross-Page
  invalidation is coordinated by an application-level policy under `app/query-invalidation/`; that
  policy imports the owning Page's Query Key factories. Do not duplicate Page Query Keys in a global
  `sharedQueryKeys` registry, and do not make one Page import another Page's Query Keys.
- Server state never enters Redux.
- Page-primary reads use `useSuspenseQuery`; the layout `Suspense` fallback owns their loading UI, so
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
| Cross-page Portal workflow/capability with its own API or model                                                            | `apps/frontend/portal/src/shared/features/<capability>/`                      |
| Reusable app-wide UI/data surface with a distinct public entry point                                                       | `apps/frontend/portal/src/shared/widgets/<widget>/`                           |
| Environment config                                                                                                       | `src/config/`                                                               |

Before moving a component into a package, remove its app dependencies: pass resolved hook state and
literal values as props, and pass render slots (`footer?: ReactNode`). A package must never import from
`apps/`.

#### Portal shared feature

Use `packages/ui` for generic, business-agnostic UI primitives. When Portal-specific presentation
is reused by multiple Portal pages, place it in `src/shared/components/<domain>/`. Keep it
presentation-only: page containers own queries, mutations, navigation and filtering; shared components
receive the required data and callbacks as props. Consumers import the component from its owning file,
never from another page slice.

Use `src/shared/features/<capability>/` when a cross-page or app-wide business capability owns a
cohesive workflow and its API/model. Use `src/shared/widgets/<widget>/` for a reusable app-wide UI/data
surface with a distinct public entry point, such as Bootstrap. A widget may own the data access needed
for that surface; it is not a generic bucket for every shared workflow. Keep files flat by default. Group related API, Query and Mutation code by operation/capability when
that keeps the flow cohesive; do not split files mechanically by technical layer. Add a barrel only
when it defines a deliberate public API for consumers. Introduce subdirectories only when the feature's
size or responsibilities genuinely require grouping. A capability used by only one page remains in
that page's slice. Do not create `src/modules/` or move page-owned code into shared merely to avoid
a directory.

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
- The shared Auth feature is the sole owner of authentication state and operations. Its `useUser`,
  `useLogin`, `useRegister` and `useLogout` hooks use TanStack Query. Do not add authentication state
  to GlobalProvider, Redux, localStorage, or another Context. App/router composition consumes the
  capability and owns redirects. The UI language comes from `useTranslation()`.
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

- No page slice imports another page slice. Reusable Portal presentation belongs in
  `src/shared/components/<domain>/`; a cross-page capability with its own API or model belongs in
  `src/shared/features/<capability>/`.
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
