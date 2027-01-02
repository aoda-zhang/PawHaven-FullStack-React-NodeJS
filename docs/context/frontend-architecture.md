# Frontend Architecture

> **Scope.** What each unit owns, and which direction the dependencies run. Every path is a locator;
> the code at that path is the authority. When they disagree, the code is right and this document is
> stale.
> For what a change must look like, read [Frontend Development Patterns](frontend-development-patterns.md).

## 1. Summary

Two apps (one of them planned), five packages.

| Unit                      | Path                     | What it is for                                                                                                                                                      |
| ------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pawhaven/portal`        | `apps/frontend/portal`   | The public site. Every user-facing feature — animal reports, guides, rescue cases — lives here.                                                                     |
| `@pawhaven/admin`         | `apps/frontend/admin`    | The backoffice for this site. **Not started yet.**                                                                                                                  |
| `@pawhaven/shared`        | `packages/shared`        | Cross-side kernel — Zod schemas, constants, pure utilities. Rules: [System Architecture §6](system-architecture-overview.md#6-shared-kernel-rules).                 |
| `@pawhaven/design-system` | `packages/design-system` | The visual source of truth. It holds no components — only the tokens, theme and utility classes every component and page builds its styling from.                   |
| `@pawhaven/i18n`          | `packages/i18n`          | Where every string is maintained — on every component and page. Nothing renders a hardcoded string.                                                                 |
| `@pawhaven/ui`            | `packages/ui`            | Generic, business-agnostic UI primitives with no business logic, reusable across front-end places.                                                               |
| `@pawhaven/frontend-core` | `packages/frontend-core` | The shared front-end layer: whatever more than one front-end place needs — the API client, error handling, storage, and the components that carry business meaning. |

## 2. Dependencies

```
  packages/shared                packages/design-system
          │                                 │
          ▼                                 ▼
   packages/i18n          packages/ui
          │                        │
          └──────────┬─────────────┘
                     ▼
          packages/frontend-core
                     │
          ┌──────────┴──────────┐
          ▼                     ▼
  apps/frontend/portal  apps/frontend/admin
```

`admin` is drawn at the same level as `portal` because it is the same kind of thing: an app that
consumes the packages below it and imports no other app.

`frontend-core` draws on all four packages above it; the apps draw on all five.

- `design-system` provides the styling for the whole system. Every front-end place draws on it —
  `portal`, `admin`, the shared components in `frontend-core`, and `ui`.
- `shared` is the only layer both front and back end read, so it carries neither. It depends on nothing
  in the workspace, and nothing may depend on it except `i18n`, `frontend-core` and the apps.
- `i18n` is read by `portal`, and by `frontend-core` where it turns error codes into messages.
- `ui` holds the pure components. `portal` picks from it, and `frontend-core` builds its own shared
  components on it.
- `frontend-core` is the shared front-end layer. `portal` reads it everywhere — the API client, the
  store setup, the router, the shell — and no package below it does.
- `portal` and `admin` are the only apps, and neither imports the other.

## 3. Portal source layout

The Portal has no outer `modules/` directory. Its source is organised by ownership:

```text
src/
├── app/                         # application composition and runtime
├── pages/
│   └── <page-slice>/             # page-owned route, container, API, views and tests
├── shared/
│   ├── components/
│   │   └── <domain>/              # Portal-specific presentation reused across pages
│   │       └── <component>.tsx   # shared presentation
│   ├── features/
│   │   └── <capability>/         # cross-page workflow/capability with its own API or model
│   │       ├── <capability>.*    # related capability code and tests, flat by default
│   │       └── <capability>.*
│   ├── hooks/
│   ├── utils/
│   └── constants/
└── config/
```

- A capability owned by one page stays inside `pages/<page-slice>/`.
- Generic, business-agnostic UI primitives belong in `@pawhaven/ui`.
- Portal-specific presentation reused by multiple pages belongs in `shared/components/<domain>/`.
  Keep it presentation-only; consumers import the intended component from its owning file. Pages own
  page-specific composition and navigation.
- A cross-page or app-wide business capability whose primary responsibility is a cohesive workflow
  belongs in `shared/features/<capability>/`. It owns that workflow's API, query/mutation hooks and
  domain-facing model; consumers use its public capability API rather than importing another Page.
- A cross-page or app-wide capability with its own API, query/mutation workflow or domain model belongs in
  `shared/features/<capability>/`. This includes data capabilities consumed by the App shell, such as
  Bootstrap, as well as workflows consumed by multiple Pages, such as Guide PDF delivery and preview.
- Reusable Portal presentation belongs in `shared/components/<domain>/`; it remains presentation-only.
  Do not introduce a separate `shared/widgets/` layer for app-wide data or workflow capabilities.
- Shared components and features may depend on Portal shared libraries and workspace packages, but never
  on `app/` or `pages/`. Pages and App composition consume shared capability code; App composition
  retains routing, orchestration and cross-feature coordination. Keep feature structures flat by default.
- `src/modules/` is forbidden. Do not recreate a second feature/module layer outside `pages/` and
  `shared/`.

## 4. Related

- [Frontend Development Patterns](frontend-development-patterns.md) — what a change must look like.
- [Backend Architecture](backend-architecture.md) — the other half of the contract.
