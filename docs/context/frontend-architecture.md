# Frontend Architecture

> **Scope.** What each Portal unit owns and which direction dependencies may flow. The code is the
> authority; update this document whenever the architecture changes.
> For implementation recipes, read [Frontend Development Patterns](frontend-development-patterns.md).

## 1. Summary

The Portal uses a **Page-oriented + Feature-based Architecture**:

- **Pages are the page-composition boundary.** A page slice owns a route and behavior that belongs
  exclusively to that page.
- **Features are the business-capability boundary.** A Feature owns a cross-page workflow or domain
  capability, including its API, server-state queries, mutations, hooks and business UI.
- **Shared is the reusable foundation.** It contains business-agnostic Portal presentation and
  utilities, not cross-page business workflows.
- **App is the composition root.** It wires providers, routing, layouts, route guards and app-level
  orchestration.

This adopts Bulletproof React's capability isolation and dependency-boundary ideas without copying
its feature-first route layout. PawHaven keeps `pages/` as the primary page organization.

## 2. Portal source layout

```text
apps/frontend/portal/src/
├── app/                         # application composition and runtime
├── pages/
│   └── <page-slice>/             # route, page container, page-only API/UI/tests
├── features/
│   └── <capability>/             # cross-page business capability and workflow
│       ├── *.api.ts              # capability-owned requests
│       ├── *.queries.ts          # capability-owned server-state reads
│       ├── *.queryKeys.ts        # capability-owned cache identity
│       ├── *.mutations.ts        # capability-owned writes
│       ├── components/           # only when business UI needs grouping
│       ├── hooks/                # only when hooks need grouping
│       └── tests/                # capability behavior tests
├── shared/
│   ├── components/               # reusable Portal presentation, no business workflow
│   ├── hooks/
│   ├── utils/
│   └── constants/
└── config/
```

Do not create empty folders just to match this example. A Feature may remain flat until its size
justifies subdirectories. Do not add `src/modules/`.

### Ownership rules

- A capability used by one page stays in `pages/<page-slice>/`.
- A cross-page business capability with its own workflow, API or domain model belongs in
  `features/<capability>/`.
- A reusable, presentation-only Portal component belongs in `shared/components/<domain>/`.
  It receives data and callbacks through props; it does not own page data fetching, mutations,
  navigation or filtering.
- Generic, business-agnostic UI primitives belong in `@pawhaven/ui`.
- Cross-frontend infrastructure belongs in `@pawhaven/frontend-core` when its package ownership
  rules require it.
- Cross-app contracts, schemas and pure utilities belong in `@pawhaven/shared`.

## 3. Dependency rules

```text
                         app
                   (composition root)
                    /           \
                   v             v
                 pages         features
                   \             /
                    v           v
                       shared
                          |
                          v
                  workspace packages
```

Allowed dependencies:

| Source | May depend on | Must not depend on |
| --- | --- | --- |
| `app/` | Pages, Features, Shared, workspace packages | another app |
| `pages/<slice>/` | Features, Shared, workspace packages, App's public runtime contracts | another Page slice |
| `features/<capability>/` | Shared, workspace packages, itself | App, Pages, another Feature at runtime |
| `shared/` | itself, `config/`, workspace packages | App, Pages, Features |
| workspace packages | only their declared lower-level package dependencies | any app source |

Additional rules:

1. Pages compose Features. Features never import Pages.
2. Feature-to-Feature value imports are forbidden. If two capabilities must work together, compose them
   in a Page or App. Type-only references may be used for stable contracts where they do not introduce
   runtime coupling.
3. A Page must not import another Page. Extract genuinely reusable behavior into a Feature or
   presentation into Shared.
4. Shared is the bottom Portal source layer. It must not reach upward through aliases or relative paths.
5. Feature internals should be consumed through an intentional public API when that provides a real
   boundary. Do not add re-export-only barrel files.

The existing `scripts/check-architecture.mjs` A1–A5 fitness functions enforce package, feature,
page, service and Shared boundaries. Extend those checks when coverage is missing; do not duplicate
the same rules in ESLint.

## 4. State ownership

| State | Owner | Rule |
| --- | --- | --- |
| Server state | TanStack Query | API response data and cache stay in Query; do not mirror them in Redux or Context |
| Global read-only user/auth state | GlobalContext | Expose `userInfo`, `authStatus`, `isAuthenticated`; auth operations remain in the Auth Feature |
| Language | i18next, exposed through GlobalContext | i18next is the source of truth; do not duplicate language in Redux |
| Existing global system/UI state | Redux Toolkit | Keep existing app UI/system state such as maintenance status; do not duplicate server state |
| Form state | React Hook Form | Keep form values and validation lifecycle with the form |
| URL state | React Router | Keep navigable/filterable state in the URL where appropriate |
| Local UI state | `useState` / `useReducer` | Keep transient component state local |

No new state library is introduced by this architecture change. The current Portal runtime has no
theme provider/state; do not invent a theme layer as part of this refactor.

## 5. Workspace package direction

| Unit | Responsibility |
| --- | --- |
| `@pawhaven/shared` | Cross-side schemas, constants and pure utilities |
| `@pawhaven/design-system` | Design tokens, themes and generated utility classes |
| `@pawhaven/i18n` | Translation resources and locale configuration |
| `@pawhaven/ui` | Generic business-agnostic UI primitives |
| `@pawhaven/frontend-core` | Shared frontend infrastructure such as API client, error handling, storage and reusable shell primitives |

Apps consume workspace packages; packages do not import app source. Portal and any future frontend app
must not import one another.

## 6. Related

- [Frontend Development Patterns](frontend-development-patterns.md) — how to implement a Page, Feature or Shared capability.
- [System Architecture](system-architecture-overview.md) — cross-application and backend architecture.
- [Backend Architecture](backend-architecture.md) — backend service and module boundaries.
