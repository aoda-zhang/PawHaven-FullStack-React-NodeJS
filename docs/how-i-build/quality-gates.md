# Gate Check: what proves a change

## Purpose

`Gate Check` is the single required merge status. It does not replace the individual checks: it waits for the applicable checks, reports their outcomes, and fails if any required check fails, is cancelled, or cannot produce a valid result.

The implementation lives in `.github/workflows/pull-request.yml`; focused validation logic lives in `.github/actions/`. The workflow is deliberately staged so fast preflight checks finish before expensive validation starts.

## Execution order

```text
Classify Changes ─┐
PR Title ─────────┼──> Preflight ──> Core Validation ──> Specialized Validation ──> Gate Check
Workflow Lint ────┘                      │                       │
                                         ├─ Static Analysis     ├─ Accessibility
                                         ├─ Unit Tests          ├─ React Doctor
                                         └─ Workspace Build    ├─ UI Package Contract
                                                                ├─ Component Catalogue
                                                                ├─ Dependency Review
                                                                └─ OSV (advisory)
```

### 1. Preflight

| Check | Trigger | Responsibility | Blocking |
| --- | --- | --- | --- |
| Classify Changes | Every normal PR/push/dispatch | Maps the diff to code, backend, frontend, UI, i18n, CSS, dependency and CI buckets | Yes |
| PR Title | Pull requests, except develop-to-main promotion PRs | Enforces `[PW-<issue>] <type>(<scope>): <subject>` (scope is optional) | Yes |
| Workflow Lint | CI workflow/action changes or dependency configuration changes | Runs actionlint against GitHub Actions workflows | Yes |
| Preflight | Every run | Rejects failed/cancelled preflight checks before core validation | Yes |

### 2. Core validation

These jobs start only after Preflight succeeds. Static Analysis always runs for a normal change; Unit Tests and Workspace Build run when source code or dependency configuration changes. The three core jobs run in parallel.

| Check | Responsibility | Scope |
| --- | --- | --- |
| Static Analysis | Repository-wide quality invariants, architecture boundaries, documentation links, agent-workflow rules, translation keys, design tokens, ESLint and TypeScript | Repository rules always; code/i18n/CSS checks according to changed paths |
| Unit Tests | Executes package test tasks through Turborepo | Changed packages and workspace dependents; all packages for dependency changes |
| Workspace Build | Verifies affected packages compile and bundle | Changed packages and workspace dependents; all packages for dependency changes |

Static Analysis calls `pnpm quality-check` once. That script owns the repository-wide scan and delegates `architecture-check`, `check:links`, and `agent-workflow-check`; the workflow must not invoke Architecture Check separately as well. The same action then runs `pnpm test:scripts` for isolated regression coverage of the architecture checker. This keeps invariant execution and rule regression tests distinct.

### 3. Specialized validation

Specialized checks run only after all applicable core checks succeed. Independent checks in this phase run in parallel.

| Check | Trigger | What it actually verifies | Blocking |
| --- | --- | --- | --- |
| Accessibility | Frontend paths changed | Playwright browser routes with axe | Yes |
| React Doctor | Frontend paths changed | React-specific code health; error-severity findings block | Yes |
| UI Package Contract | Frontend paths changed | UI package exports/build output/sideEffects and Portal production CSS contract | Yes |
| Component Catalogue | UI package/design-system/story paths changed | Storybook accessibility, Storybook build and required story presence | Yes |
| Dependency Review | Every pull request | Reviews newly introduced dependencies; high severity and above fail | Yes |
| Dependency CVEs (OSV) | Every pull request, or dependency changes on push | Lockfile vulnerability scan; findings are currently report-only while the existing backlog is remediated | No — advisory |

### 4. Gate Check

The `Gate Check` job is the only required status check. It uses `if: always()` so it still runs when an earlier job fails or is cancelled. It waits for every job, then:

- Fails for any required job result other than `success` or an intentional `skipped`.
- Treats a skipped path-scoped check as not applicable to that diff.
- Treats OSV as advisory only; a scanner execution error is visible in the summary but does not currently block merges.
- Publishes or updates one sticky PR summary comment with the status of each check and available failure annotations.

A develop-to-main promotion PR reuses validation performed when changes entered develop. Its validation jobs are intentionally skipped; Gate Check records that exception explicitly.

## Change classification

| Bucket | Paths |
| --- | --- |
| `code` | `**/*.ts`, `**/*.tsx`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs` |
| `backend` | `apps/backend/**`, `packages/backend-core/**`, `packages/shared/**` |
| `frontend` | `apps/frontend/**`, `packages/ui/**`, `packages/frontend-core/**`, `packages/design-system/**`, `doctor.config.json` |
| `ui` | `packages/ui/**`, `packages/design-system/**`, `**/*.stories.*` |
| `i18n` | `packages/i18n/**`, frontend TypeScript/TSX, `packages/frontend-core/**`, shared types |
| `css` | `**/*.css` |
| `deps` | root and workspace `package.json` files, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `turbo.json` |
| `ci` | `.github/**` |

A manual workflow dispatch treats every bucket as changed. Root and workspace package manifests plus the lockfile are included in `deps`, so dependency changes trigger full-workspace typecheck, tests and build.

## Related workflows

- `pull-request.yml`: staged Gate Check orchestration and the only required merge status.
- `sonar.yml`: independent SonarQube Cloud analysis and PR decoration. It is not currently a dependency of Gate Check; do not describe it as merge-blocking.
- `release.yml`: release publishing workflow, not a validation gate.

## Local commands

| Command | Responsibility |
| --- | --- |
| `pnpm quality-check` | Repository quality, architecture, documentation links and agent-workflow invariants |
| `pnpm test:scripts` | Script-level regression tests, including Page/Feature/Shared boundaries |
| `pnpm check:i18n` | Translation catalogue validation |
| `pnpm token-check` | Design-token audit |
| `pnpm lint` | Workspace lint |
| `pnpm typecheck` | Workspace typecheck |
| `pnpm test` | Workspace unit tests |
| `pnpm build` | Workspace build |
| `pnpm doctor:react` | Local React Doctor scan |

## Adding or changing a check

1. Give each invariant one owning script/action; do not duplicate its invocation in another gate.
2. Add the check to the phase that matches its dependencies and runtime cost.
3. Add a precise path condition when the check is genuinely irrelevant to some diffs; do not skip checks merely to hide failures.
4. Add the job to Gate Check's `needs`, the enforcement list, and the PR summary definitions.
5. Verify both a passing run and a deliberately failing run before making the check required.

## Testing standards and the Testing Skill

- `.opencode/skills/testing/SKILL.md` defines behavior-focused test design, isolation, determinism, mocking boundaries, test layers, coverage interpretation, and review criteria. It does not add a test runner or change CI policy.
- The `agent-workflow-check` verifies that the Skill exists and that the Implementer, Tester, Reviewer, and PR Reviewer each contain a positive, scope-specific instruction to load it for test-related work. These are mechanical instruction-text checks; they do not semantically evaluate an agent's runtime behavior.
- Static Analysis runs `pnpm quality-check`, which delegates to `agent-workflow-check`. The required `Gate Check` aggregates Static Analysis with the other applicable checks; the Testing Skill check is not a separate CI job.
- Unit Tests continue to run the existing affected-package Vitest tasks. The Accessibility job is not represented as full product E2E, and no repository-wide coverage threshold or mandatory mutation-testing job is introduced.
