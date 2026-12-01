# Quality gates: what proves a change

> This document covers **which mechanical gate owns which invariant**, where each runs, and how a
> new gate is added. The rules themselves live in the canonical docs; this is the map.

## Why gates exist

A document is a claim; a gate is proof. Every claim this repo makes about boundaries, tokens,
translations, links, or agent wiring is checked by a command you can name and show output from.
Nothing here grades code — the gates are binary: pass or fail, warning or finding.

## The gate map

| Command                                      | Owns                                                          | Runs in                                                 |
| -------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------- |
| `pnpm quality-check`                         | Repository health scan (below); delegates the two named gates | CI (PR checks), local                          |
| `pnpm architecture-check`                    | Import boundaries A1–A5                                       | CI, local                                               |
| `pnpm token-check`                           | Design-token drift (CSS + source)                             | pre-commit, CI (`Lint, typecheck and repository rules`) |
| `pnpm check:i18n`                            | Translation key naming, usage and JSON validity               | CI (`Lint, typecheck and repository rules`), local      |
| `pnpm check:links`                           | Relative doc links and anchors                                | CI (via `quality-check`), local                         |
| `pnpm agent-workflow-check`                  | Agent/command/skill harness invariants                        | local, review                                           |
| `pnpm doctor:react`                          | React Doctor over the projects listed in `doctor.config.json` | CI (PR checks, React Doctor), local          |
| `pnpm lint` / `typecheck` / `test` / `build` | Per-package checks via Turborepo                              | CI (PR checks), local                          |

### `check:i18n`

`scripts/check-i18n-keys.mjs` owns the catalogue's shape. Naming, usage and template-literal findings
fail the gate; dead-key findings print as warnings so they can be cleaned up incrementally. On a pull
request the blocking findings are also emitted as GitHub annotations on the affected file and line,
alongside the console output, so they appear in the PR's Files view as well as in `Gate`'s sticky
summary comment.

| Axis             | Rule                                                                                                                                                                                                                       | Blocking      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| File and top key | every UI locale file declares exactly one top-level key, equal to its filename in camelCase, and no two files in a locale share a key                                                                                      | yes           |
| Segments         | top-level and group segments are camelCase, leaves are snake_case, and `errorMessage.<CODE>` leaves are UPPER_SNAKE                                                                                                        | yes           |
| Usage            | every `t('literal')` call and key-like string literal in the portal, `frontend-core` or the shared schemas exists in every locale; the runtime menu key `auth.logout` is allowlisted because the backend writes it as data | yes           |
| Dead keys        | a defined leaf no source reference reaches. `errorMessage.*` and `common.*` are excluded: server codes are dynamic, and `common.*` labels can live in MongoDB menu rows translated through `t(item.label)`                 | no — warning  |
| Template keys    | a `t` call with a backtick-quoted key hides the key from the scanner and fails the gate; the only allowed template is `errorMessage.${code}`                                                                               | yes           |
| Duplicate values | a key changed by this diff whose value already exists under another key; `--strict` makes it fail                                                                                                                          | no — advisory |

## Quality Gate jobs

`pull-request.yml` is the event-triggered entry point shown in Actions. It calls the reusable `quality-gate.yml` workflow, which owns the parallel check jobs and their `Aggregate results` fan-in. The caller then exposes a normal, standalone `Gate` job so the required status-check name remains exactly `Gate`. The reusable workflow is not independently triggered. Its jobs are named after the
invariant they prove, and the `changes` job decides which of them run:

| Job                                    | Runs when                                                                                                                                                          | Proves                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Classify changed areas`               | always (pull request, push, manual dispatch; a manual dispatch sets every bucket true)                                                                             | Path filters decide which checks the diff can affect                                                                                                                                                                                                                                                                                                                                                     |
| `PR title`                             | pull requests only; a push skips it                                                                                                                                | The title matches `[PW-<issue>] <type>(<scope>): <subject>`                                                                                                                                                                                                                                                                                                                                              |
| `Lint, typecheck and repository rules` | always; architecture and repository rules always, i18n keys on `i18n` (including `packages/shared/types`), tokens on `css`, code checks on `code` or `deps` | Architecture boundaries, repository rules, translation keys/duplicates, design tokens, changed-file ESLint, affected-package typecheck |
| `Unit tests` | `code` or `deps` | Vitest in Turbo-affected packages (changed packages plus workspace dependents; all packages for `deps` changes) |
| `Workspace build` | `code` or `deps` | Turbo build of affected packages and their workspace dependencies/dependents; all packages for `deps` changes |
| `Workflow lint`                        | `ci` or `deps`                                                                                                                                                     | actionlint (pinned version and checksum) over every workflow, shellcheck findings included                                                                                                                                                                                                                                                                                                               |
| `Accessibility`                        | `frontend`                                                                                                                                               | axe over every portal route through `e2e/a11y.spec.ts`; story-axe lives in `Component catalogue`                                                                                                                                                                                                                                                                                                         |
| `Component catalogue`                  | `ui`                                                                                                                                                     | Chromium → `test-storybook` over every story → Storybook build → required-story check                                                                                                                                                                                                                                                                                                                    |
| `UI package contract`                  | `frontend`                                                                                                                                               | `@pawhaven/ui` + workspace build → `verify:package` → Portal bundle CSS contract                                                                                                                                                                                                                                                                                                                         |
| `React Doctor`                         | `frontend`; `doctor.config.json` is a `frontend` path, so a config-only PR runs it                                                                       | The full rule set (`scope: full`) over the project list in `doctor.config.json`; error-severity findings fail the job. Rule severity comes from that config and nothing is implied: `no-array-index-as-key` is not an error unless it is added there. No CLI `--project` override — the workflow passes `project: ''` so the action omits the flag, and `pnpm doctor:react` passes no `--project` either |
| `Dependency review`                    | pull requests only                                                                                                                                                 | `dependency-review` blocks a PR that introduces a high-severity advisory; push runs skip it                                                                                                                                                                                                                                                                                                              |
| `Dependency CVEs (OSV)`                | pull requests, or any run with `deps`                                                                                                                              | Lockfile CVE scan against OSV, uploaded as SARIF; report-only while the tree has open advisories                                                                                                                                                                                                                                                                                                         |
| `SonarQube analysis (advisory)`        | always                                                                                                                                                             | Platform analysis; blocking only when `SONAR_REQUIRED=true`                                                                                                                                                                                                                                                                                                                                              |
| `Gate`                                 | always (`if: always()`)                                                                                                                                            | Fails if any relevant job failed or was cancelled                                                                                                                                                                                                                                                                                                                                                        |

The repository variable `SONAR_REQUIRED` decides whether Sonar's verdict is binding:

| `SONAR_REQUIRED` | Effect                                                                     |
| ---------------- | -------------------------------------------------------------------------- |
| unset or `false` | The scan still runs and reports on the PR; `Gate` ignores its result.      |
| `true`           | A failed or cancelled scan fails `Gate`, so the pull request cannot merge. |

It lives in Settings → Secrets and variables → Actions → Variables, so flipping the switch needs no
branch-protection change and no workflow edit.

### Required check and summary comment

`Gate` is the only required status check in the `main` ruleset. It is a normal job in
`pull-request.yml`, not inside the reusable workflow, so GitHub reports the exact check name `Gate`
without a reusable-workflow caller prefix. It waits for `PR checks` and fails if that reusable
workflow does not succeed.

`Gate` also posts a sticky comment on the pull request (marker `<!-- quality-gate-summary -->`): it
creates the comment on the first run and updates the same comment afterwards. The table lists every
job result and ends with `Gate result: ✅ passed` or `Gate result: ❌ blocked — <jobs> failed`.

Below the table a `### Details` section lists up to 20 check-run annotations from the failing checks —
i18n naming/missing/template failures and design-token violations, for example — as
`- \`path:line\` — message (check)`, with `_…and N more_` when there are more. When the failing checks
produced no file annotations, it says so and points at the failing check log instead.

- **Blocking:** `changes`, `title`, `static`, `unit`, `build`, `workflow-lint`, `a11y`, `catalogue`,
  `ui-package`, `security`, `react-doctor` (error-severity findings only), and `sonar` only when
  `SONAR_REQUIRED=true`.
- **Advisory:** `osv`, and `sonar` unless required — reported with ⚠️ and never block a merge on
  their own.

### Diff-scoped code checks

The code checks use the base-to-HEAD diff from the change classifier:

- **ESLint** runs on added, modified, or renamed source files only. If the ESLint configuration
  (`.eslintrc.cjs`, `.eslintignore`, or `libs/eslint-config/`) changes, full workspace lint runs
  because the rule set may affect every file.
- **Typecheck, unit tests, and build** use Turbo's `...[BASE]` filter. Turbo selects packages changed
  by the diff and their downstream workspace dependents. Task dependencies build required upstream
  packages through the existing `dependsOn: ["^build"]` graph.
- A change in the existing `deps` bucket, or a manual dispatch, runs the full workspace tasks.
- Architecture and repository-quality checks remain repository-wide because they validate global
  invariants rather than individual source files.

For example, adding a model and its tests under `packages/backend-core` lints only those changed
source files, then typechecks/tests/builds `@pawhaven/backend-core` and workspace packages that
consume it. Unrelated packages are not included.

### Execution model

- `Classify changed areas` runs first and publishes one output per path bucket.
- Every other check declares `needs: [changes]` and runs in parallel: no check waits for another.
  `PR title` is the exception — a push has no title, so it depends only on the event.
- `Aggregate results` inside the reusable workflow needs every check and runs with `if: always()`, so it reports whatever the checks did and publishes the PR summary.
- The caller's standalone `Gate` job needs only the reusable `checks` job and runs with `if: always()`; this preserves the exact required status-check name.
- There is no sequential "gate order". The order in `Gate`'s `needs` list — `changes`, `title`,
  `static`, `unit`, `build`, `workflow-lint`, `a11y`, `catalogue`, `ui-package`, `react-doctor`,
  `security`, `osv`, then the advisory `sonar` — is display-only, as is the order of jobs in the
  file.
- Skipped checks are ignored by `Gate`; a `failure` or `cancelled` result in a job that ran fails
  it. Sonar only counts when `SONAR_REQUIRED=true`.
- Path buckets: `code`, `backend`, `frontend`, `ui`, `i18n`, `css`, `deps`, `ci` — the table below
  lists the globs each owns. A manual dispatch treats every bucket as changed.

| Bucket     | Glob patterns                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `code`     | `**/*.ts`, `**/*.tsx`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs`                               |
| `backend`  | `apps/backend/**`, `packages/backend-core/**`, `packages/shared/**`, `libs/**`                     |
| `frontend` | `apps/frontend/**`, `packages/ui/**`, `packages/frontend-core/**`, `packages/design-system/**`     |
| `ui`       | `packages/ui/**`, `packages/design-system/**`, `**/*.stories.*`                                    |
| `i18n`     | `packages/i18n/**`, `apps/frontend/**/*.ts`, `apps/frontend/**/*.tsx`, `packages/frontend-core/**` |
| `css`      | `**/*.css`                                                                                         |
| `deps`     | `pnpm-workspace.yaml`, `turbo.json` (root `package.json` and `pnpm-lock.yaml` do not fan out checks) |
| `ci`       | `.github/**`                                                                                       |

Because unrelated jobs are skipped, branch protection requires **`Gate` only**. The reusable
workflow's `Aggregate results` job treats skipped checks as irrelevant; the caller's standalone
`Gate` reports the aggregate outcome under the exact required check name.

## What `quality-check` owns

`scripts/check-quality.mjs` is a scan, not an aggregator of everything:

1. **Orphaned docs** — a `docs/**/*.md` file no entry point reaches.
2. **Stale paths** — a live reference to a resource the refactor retired.
3. **Duplicate-rule candidates** — the same normative sentence in two files (warning-only; a human
   decides whether it is a restatement or a reference).
4. **Rules pointer** — `docs/context/agent-constraints.md` is reachable from `AGENTS.md`.
5. **Approval workflow** — every file-change entry point requires explicit plan approval.

It **delegates** rather than duplicates: `architecture-check` and `check:links` run as subprocesses
and their exit status is folded into its own. Token checks and harness verification are named as
owners, not reimplemented.

## Architecture rules A1–A5

`scripts/check-architecture.mjs` enforces what the architecture docs describe:

| Rule | Enforces                                                                                |
| ---- | --------------------------------------------------------------------------------------- |
| A1   | Package dependency direction; a backend service imports packages, never another service |
| A2   | Frontend slice isolation, except an explicit allowlist                                  |
| A3   | `core-service` cross-module imports only from `home`, via an explicit allowlist         |
| A4   | Only `portal` exists; there is no `apps/frontend/admin`                                 |
| A5   | Frontend layer direction — each layer reads only the layers below it                    |

An unlisted deviation fails the gate. A deliberate deviation is an allowlist entry in the same
change, plus a note in the affected feature doc.

## Local hooks

| Hook         | Runs                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| `pre-commit` | `lint-staged` (ESLint `--fix`, Prettier) on staged files, then `@pawhaven/design-system` `token-check` |
| `commit-msg` | `commitlint --edit` against `commitlint.config.cjs`                                                    |

The hooks are a fast local filter, not the full suite: `pnpm lint`, `pnpm typecheck`, and the tests
still run in CI.

## CI wiring

| Workflow                       | Purpose                                                                                                                                                                                                                                                                                                      | Also called by     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| `pull-request.yml`              | Event-triggered entry point for PRs, pushes to `develop`/`main`, and manual runs; calls the reusable quality gate | —                  |
| `quality-gate.yml`             | Reusable workflow: classifies the diff, runs the parallel checks, then aggregates them and posts the sticky PR summary | `pull-request.yml` |
| `sonar.yml`                    | SonarQube Cloud analysis; blocking only when the `SONAR_REQUIRED` variable is `true`                                                                                                                                                                                                                         | `quality-gate.yml` |
| `opencode-review.yml.disabled` | Disabled, preserved PR reviewer definition — no triggers                                                                                                                                                                                                                                                     | —                  |

The gate is triggered by `pull-request.yml` on pull requests and pushes to `develop`/`main`; `release.yml` does not re-run
it: a release builds the chosen service and publishes that artifact straight to production after
the `prod` environment approval.

`release.yml` is not a gate: it runs no tests and no lint. It only publishes what the gate already
checked, so the checks that matter are the merge-time gates.

## Adding a gate

1. Put the logic in `scripts/` as one focused Node script with `exit 0 = clean, 1 = finding`.
2. Add a root `package.json` script; never let a gate be invoked ad hoc only.
3. Wire it into the reusable `quality-gate.yml` workflow (and `quality-check` if it is a repository-health concern), or
   into the hook that needs it. Gates that share mutable resources stay sequential.
4. Never add a bypass flag. If a gate is wrong, fix the gate in its own change.

## Known gaps

- `auth-service` has no tests (`backend-development-patterns.md` records this as a gap, not a pattern).
- No health endpoints exist, so no gate can probe one.
- `check:i18n` parses top-level locale files only; `documents/` is covered by its own rules.
- Gate coverage is directory-based (`token-check` scans a fixed list of paths); a new package is not
  scanned until it is added to that list.
