# Testing strategy: which layer proves what

> This document describes the repository's test architecture and CI wiring. Test design and review
> standards live in the `testing` skill; execution and evidence rules live in the `verification` skill.

## Layers

| Layer                | Tool                                              | Location                                               | Proves                                                 |
| -------------------- | ------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Static               | TypeScript, ESLint, architecture/token/link gates | workspace                                              | Types, style, boundaries, tokens, docs links           |
| Unit                 | Vitest                                            | co-located `*.test.ts` beside source                   | Pure logic, services, guards, mappers                  |
| Page-slice component | Vitest + Testing Library                          | one `tests/` directory directly under `pages/<slice>/` | User-observable behaviour of a page and its components |
| Integration          | Vitest / test infrastructure owned by the package | module, persistence, adapter, or HTTP boundary         | Real collaboration across components at a boundary    |
| Storybook browser    | Vitest browser mode + Playwright Chromium         | `packages/ui/.storybook/vitest.config.ts`              | Stories render and behave in a real browser            |
| E2E                  | Playwright                                        | repo root (`pnpm test:e2e`)                            | Real user journeys against a running app               |

The integration row describes the intended test layer, not a claim that every service currently
has a dedicated integration suite or CI job. Follow the issue-level scope and actual package setup.

## Commands

| Command                                     | Runs                               |
| ------------------------------------------- | ---------------------------------- |
| `pnpm test`                                 | `turbo run test` across workspaces |
| `pnpm --filter @pawhaven/core-service test` | One service's suite                |
| `pnpm --filter @pawhaven/portal test`       | Portal page-slice tests            |
| `pnpm --filter @pawhaven/ui test`           | UI component tests                 |
| `pnpm --filter @pawhaven/ui test-storybook` | Storybook stories in real Chromium |
| `pnpm --filter @pawhaven/ui test:cov`       | UI coverage run                    |
| `pnpm test:e2e`                             | Playwright end-to-end              |

Use only commands declared by the package. Not every workspace package exposes `test` or
`test:cov`.

## What each layer must assert

- **Backend**: what a caller can observe — status, envelope, headers, and persisted state where
  relevant. A guard test must fail without the guard; an authentication change without regression
  coverage is not finished.
- **Frontend**: what a user can observe. A bug's reproduction must fail before the fix and pass
  after it, on the same surface. Do not restate the implementation in a test.
- **Integration**: keep PawHaven collaborators real across the boundary under test; isolate external
  systems and test data. Assert the complete relevant contract, not only that a mock was called.
- **Storybook**: the story itself is the fixture; the browser test proves interaction and rendering,
  including accessibility checks via the `@storybook/addon-a11y` addon.
- **E2E**: only journeys the acceptance criteria name; direct entry and in-app navigation for routes,
  allowed and denied paths for authorization.

## CI wiring

- `.github/workflows/pull-request.yml` is the PR quality-gate entry point. The `Unit tests` job runs
  Vitest through Turbo for affected workspace packages when source code or workspace dependency
  configuration changes.
- The `Accessibility` job installs Chromium and runs `e2e/a11y.spec.ts` for frontend changes. This
  is a browser accessibility check, not a full product E2E suite.
- The `Component catalogue` job runs Storybook browser tests and the Storybook build for UI changes.
- There is no separate full end-to-end PR job today. `pnpm test:e2e` remains a local/on-demand
  command; do not report the full suite as a required PR check.
- The separate `.github/workflows/sonar.yml` workflow collects LCOV coverage for shared,
  backend-core, frontend-core, UI, Portal, and document-service before SonarQube analysis. It is
  independent of the required `Gate Check` status check.
- Gateway and core-service have `test:cov` scripts but are not currently included in the Sonar
  coverage collection steps. Auth-service has no test suite today. These are explicit coverage
  gaps, not evidence that those services passed tests.
- The PR static quality job runs `pnpm quality-check`, which delegates to
  `pnpm agent-workflow-check`. That check validates the Testing Skill exists and is routed through
  the Tester, Implementer, Reviewer, and PR Reviewer instructions.

## Rules

- Run only existing checks; do not add a test framework or bypass a gate.
- A passing build or typecheck does not prove runtime behaviour; state which layer proved what.
- Never edit tests to mask a defect; a missing regression test is reported as a gap.
- Serialize tests that share a database, port, fixture, account or browser session.
- Do not set repository-wide coverage thresholds until package baselines and a threshold policy are
  established. Coverage is diagnostic, not a measure of test quality.
- Use mutation testing selectively for critical business logic after tool compatibility and runtime
  cost are understood; it is not a required full-repository PR check.

## Known gaps

- `auth-service` has no tests today — a recorded gap, not a pattern.
- Gateway and core-service coverage are not yet part of the Sonar coverage collection.
- Full product E2E depends on a running app, services and isolated data; when not run, report
  `NOT RUN`, never a pass.
- There are no automated tests for the `.opencode/plugins/*` model-routing plugins.
