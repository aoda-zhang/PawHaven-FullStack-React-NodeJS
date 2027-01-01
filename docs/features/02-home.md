# Feature: Home (`portal/src/pages/home`)

> **Status**: Implemented · **Verified against**: `core-service/modules/home`, `core-service/modules/adoption`, `portal/pages/home`
> **Feature docs**: [README](README.md) · **Sources**: [Product Blueprint §3, §9](../product/product-strategy.md) · [Frontend Architecture](../context/frontend-architecture.md) · [Design tokens](../../packages/design-system/src/tokens)

The public landing page, `/`. It is the only page that aggregates two backend modules into one
request, and the only place the adoptable-pets catalogue appears at all.

## 1. Sections

`Home.tsx` renders four sections in this order, in a single `flex flex-col` column:

| Order | Section        | Component                                          | Data key        |
| ----- | -------------- | -------------------------------------------------- | --------------- |
| 1     | Hero           | `components/Hero.tsx`                              | `heroStats`     |
| 2     | Rescue cases   | `shared/components/rescue-cases/RescueCasesSection` | `latestRescues` |
| 3     | Adoptable pets | `components/AdoptablePetsSection.tsx`              | `adoptablePets` |
| 4     | Stray CTA      | `components/StrayCTA.tsx`                          | static          |

`Home.tsx` calls `useSuspenseQuery(homeQueryOptions())` once and passes the resulting `HomeData` to
the sections as props. Loading is owned by the shell: a pending query suspends into `RootLayout`'s
`<Suspense fallback={<Loading />}>`, so there is no `HomeSkeleton` and no page-level
loading branch. `Hero.tsx` receives `heroStats`; it does not fetch.

### 1.1 Hero

`components/Hero.tsx`. Two-column on `lg+` (`lg:w-7/12` copy, `lg:w-5/12` image, image
`hidden` below `lg`), copy-only below that. The banner is a static `/images/hero-banner.webp`
declared as a `<link rel="preload">` in `index.html` guarded by `media="(min-width:1024px)"`, so the
hint only applies to the layout that paints it. It is not a CMS asset, and it is not deferred: the
`<img>` sits in a `hidden lg:block` wrapper without `loading="lazy"`, so the file is downloaded at
narrow viewports even though it is never painted.

It holds the three hero stats, mapping `heroStats` through `toLocaleString()` against
`home.hero_stat_rescues` / `_adopted` / `_volunteers`. Two CTAs: the primary navigates to
`routePaths.reportAnimal`; the secondary scrolls to `#adoptable-pets`.

The headline uses `<Trans i18nKey="home.hero_headline" components={{ highlight: <em className="text-primary not-italic" /> }} />`,
so the highlighted span is a component slot rather than a concatenated string.

### 1.2 Rescue cases

`RescueCasesSection` is presentation shared by both pages at
`shared/components/rescue-cases/RescueCasesSection.tsx`. Both pages supply their own data and callbacks;
there is no Page-to-Page dependency. Full detail in [Rescue Cases](04-rescue-cases.md).
Full detail in [Rescue Cases](04-rescue-cases.md).

The homepage passes `showStatusSummary={false}` and leaves `isLoading` at its default, so the
needs-help/in-progress counter the section can render is suppressed. Loading is owned by the layout
`Suspense` fallback, so `Home` never passes `isLoading`.

### 1.3 Adoptable pets

`components/AdoptablePetsSection.tsx` + `AdoptablePetsSectionSkeleton.tsx` + `components/PetCard.tsx`.
A horizontal scroller of `PetCard`s. The section is **presentational** — it takes
`pets`, `onPetClick`, `onSeeAll`, `isLoading` and fetches nothing; the home query supplies the rows.

`Home` passes only `pets`, so cards are non-interactive and the optional "see all" button is not
rendered. There are no dead adopt links in the current page.

### 1.4 Stray CTA

`components/StrayCTA.tsx`. A full-bleed gradient band with a `PawPrint` mark, a heading and
description taken from the `footer.*` namespace, and one `/report-animal` button
(`routePaths.reportAnimal`). The dead `/volunteer` secondary CTA has been removed.

**`StrayCTA` is still duplicated.** A near-verbatim copy lives at
`pages/report-animal/components/StrayCTA.tsx`, differing only by a `full-width` class on the
outer `<section>`. Two pages use it, so it is a graduation candidate for `packages/ui`; today it
is a copy-paste that can drift (tracked as P3-04).

## 2. End-to-End Flow

```mermaid
flowchart TD
    A[GET /] --> B[RootLayout · useBootstrapQuery<br/>GET /core/bootstrap]
    A --> C[homeRoute · eager component]
    C --> D[Home · useSuspenseQuery<br/>homeQueryOptions → GET /core/home]
    D --> P{query pending}
    P -->|yes| Q[RootLayout Suspense fallback<br/>Loading]
    P -->|no| E[Hero · RescueCasesSection<br/>AdoptablePetsSection · StrayCTA]
    E --> F{click a case}
    F --> G[/rescue/detail/:id]
    E --> H{click a pet}
    H --> I[No handler: cards are non-interactive]
    E --> J{CTA}
    J --> K[/report-animal]
```

There are no route loaders. `RootLayout` owns the bootstrap query and skips it on auth pages via
`enabled: !isAuthPage`; the auth routes are lazy-loaded. `Home` reads the home query through
TanStack Query's suspense cache, so a revisit is served from cache unless the query is stale. A cold
cache suspends into the layout's `Loading` fallback; there is no query `meta` and no page
skeleton. `homeRoute` imports `Home` eagerly, so the landing page is part of the initial bundle. The
home request is all-or-nothing: if any of the three key reads fails, the query rejects and the
nearest `ContentFallback` error boundary replaces the page content with the system error view.

## 3. Endpoint

`GET /api/core/home` · `@OptionalAuth()` · `core-service/modules/home`.

`HomeService.getHomeData` fans out three reads in parallel:

| Read            | Source                                                                               |
| --------------- | ------------------------------------------------------------------------------------ |
| `heroStats`     | `animalReports.count()`, `adoptablePet.count()`, auth-service `GET /volunteer-count` |
| `latestRescues` | `RescueService.findAll(undefined, featureFlag.latestRescueLimit)`                    |
| `adoptablePets` | `AdoptionService.findAll(undefined, featureFlag.adoptablePetLimit)`                  |

Both limits come from `featureFlag.*` in config, not from query parameters.

Because `latestRescues` comes from `RescueService.findAll` with no status, it inherits the
public-status filter: the homepage never shows a `pendingReview`, `rejected`, or `deceased` report.

`getHomeData` uses `Promise.all`. The response is only returned when all three reads succeed; any
rejected read rejects the request. Infrastructure failures are mapped by the shared exception
filter (503), so the portal renders the system error view instead of a partial homepage.

### 3.1 Hero stats

```
totalRescues    = animalReports where deletedAt not set
                  and animalStatus in the public set
                  (needsHelp, rescueInProgress, underTreatment, recovering,
                   awaitingAdoption, adopted)
totalAdopted    = animalReports where animalStatus = 'adopted'
                 + adoptablePet where adoptionStatus = 'adopted'
totalVolunteers = auth-service GET /volunteer-count
```

Three caveats, all load-bearing:

- `totalRescues` excludes non-public statuses, so a new report stays out of the hero figure until a
  volunteer review publishes it. See [Rescue Cases §5](04-rescue-cases.md#5-status).
- `totalAdopted` sums two collections, and **no code ever writes `animalStatus: 'adopted'`** — see
  [Rescue Cases §5](04-rescue-cases.md#5-status). The rescue half of that number is structurally
  zero, so the figure is really "adopted pets in the hand-maintained catalogue".
- The `volunteer-count` call is a genuine cross-service HTTP hop. It is part of `heroStats`, so an
  unreachable auth-service rejects the home request rather than rendering a misleading `0`.

## 4. Adoptable Pets (read-only)

The `adoption` module has no portal feature folder of its own. It exists only as
[§1.3](#13-adoptable-pets) of this page.

| Method | Path                           | Policy            | Notes                                          |
| ------ | ------------------------------ | ----------------- | ---------------------------------------------- |
| GET    | `/api/core/adoptable-pets`     | `@OptionalAuth()` | `?status=` `?limit=`                           |
| GET    | `/api/core/adoptable-pets/:id` | `@OptionalAuth()` | 400 if missing or soft-deleted — **no caller** |

`findAll` filters `deletedAt: { isSet: false }`, optionally `adoptionStatus`, orders by
`createdAt` desc, and applies `take`. As with the rescue feed, `limit` truncates rather than
paging.

`AdoptablePet` in `apps/backend/core-service/src/prisma/mongodb/schema.prisma`:

| Field            | Type     | Notes                                                   |
| ---------------- | -------- | ------------------------------------------------------- |
| `id`             | ObjectId | `@map("_id")`                                           |
| `name`           | String   |                                                         |
| `animalType`     | String   |                                                         |
| `age`            | String   | Free text here, **not** `baby \| adult` as in rescues   |
| `sex`            | String   |                                                         |
| `breed`          | String   |                                                         |
| `location`       | String   | A single string, not the rescue location object         |
| `waitingDays`    | Int      |                                                         |
| `tags`           | String[] |                                                         |
| `photo`          | String   | One photo, as a URL — not the array of URLs rescues use |
| `rescuedFrom`    | String   |                                                         |
| `rescueDuration` | String   | Free text, not a number                                 |
| `medicalRecords` | String[] |                                                         |
| `temperament`    | String   |                                                         |
| `adoptionStatus` | String   | `@default("available")`, indexed                        |

`adoptionStatus` is an unconstrained string. The code reads the literal `adopted` when counting for
the hero stats, and the schema comment names `available | pending | adopted`, but no enum or
validation constrains writes.

**There is no link between a pet and a rescue case** — no `caseId`, no `rescueCaseId`, no foreign
key. The blueprint has `AWAITING_ADOPTION` produce a listing; the code has no such rule. `HomeService`
queries the two collections in parallel and returns them side by side.

## 5. Data Model

No homepage-owned collection. `HomeData` (`packages/shared/types/Home.schema.ts`) is a read model
assembled at request time from `heroStats`, `latestRescues` and `adoptablePets`. All three fields
are required; there is no partial/degraded response shape.

## 6. Frontend Files

| File                                                | Role                                   |
| --------------------------------------------------- | -------------------------------------- |
| `route.tsx`                                         | `homeRoute` (index, `Component: Home`) |
| `index.tsx`                                         | §1                                     |
| `components/Hero.tsx`                               | §1.1                                   |
| `components/AdoptablePetsSection.tsx`               | §1.3 — presentational                  |
| `components/AdoptablePetsSectionSkeleton.tsx`       | The section's own loading capability   |
| `components/PetCard.tsx`                            | One pet                                |
| `components/StrayCTA.tsx`                           | §1.4 — duplicated in `report-animal`   |
| `api/home.api.ts` / `.queries.ts` / `.queryKeys.ts` | The call and its cache key             |
| `types.ts`                                          | Section-local types                    |
| `tests/AdoptablePetsSection.test.tsx`               | Section states                         |
| `tests/Home.test.tsx`                               | Cached data + route error boundary     |

`homeRoute` is eager. The auth routes are lazy; `RootLayout` remains the single bootstrap owner.

`home.api.ts` parses the response with `HomeDataSchema`, so a malformed response fails at the API
boundary rather than during render.

## 7. What Does Not Exist

- **No map.** The rescue section is a horizontal card list. `locationObj` is stored and returned
  but never rendered as a pin, and `distance` is a hard-coded `0`.
- **No stories, no knowledge base, no search, no filters.** The blueprint homepage has five content
  sections; this one has four, two of which are static.
- **No species/status/radius filtering.** `GET /core/rescues` accepts `status` and `limit`, and the
  homepage passes neither a status nor a user-chosen limit.
- **No featured/curated state.** Ordering is `createdAt` desc.
- **No server-side search.**
- **No adoption flow.** The catalogue is read-only: no applications, no agreements, no
  finalisation, and no way to create, update, or delete a pet — there
  is no seed script and no admin path, so the collection is populated by hand.
- **No linkage to a rescue case**, so `AWAITING_ADOPTION` creates nothing.
- **No CMS.** The hero banner and every headline are build-time assets and translation keys.

## 8. Related Docs

- [Rescue Cases](04-rescue-cases.md) — the feed §1.2 embeds
- [App Shell & Bootstrap](07-app-shell-bootstrap.md) — the other boot-time request
- [Product Blueprint §3 (Discovery), §9 (Adoption)](../product/product-strategy.md) —
  the intended section list and adoption flow
