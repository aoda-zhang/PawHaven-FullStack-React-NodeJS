---
name: testing
description: Design, review, and improve reliable behavior-focused tests across PawHaven frontend, backend, integration, and E2E layers.
---

# Testing

Load when creating, changing, reviewing, or auditing tests, test fixtures, test configuration, coverage, or test-related CI.

This skill defines test quality and design. The `verification` skill separately defines how to select and execute checks and record evidence. Load both when implementing and verifying test changes.

## Required workflow

1. **Inspect the actual project** — Read the affected package scripts, Vitest/Playwright configuration, existing test conventions, and relevant production code before proposing a test. Do not assume a framework, command, fixture, service, or test layer exists.
2. **Choose the lowest useful layer** — Prefer a focused unit test for isolated logic; use integration tests for collaborating modules, persistence, adapters, or HTTP boundaries; use Playwright E2E only for user journeys that need a real browser and running system.
3. **Define observable behavior** — State the input/action and externally observable result before writing assertions. Include relevant success, failure, authorization, validation, and boundary cases.
4. **Keep tests trustworthy** — Make each test independent, deterministic, readable, and specific. Mock external systems at their boundaries; do not mock away the behavior under test.
5. **Prove regression value** — Ask what realistic defect would make the test fail. Replace assertions that only prove existence or mirror implementation details with assertions about behavior and outcomes.
6. **Review coverage honestly** — Consider statements, lines, functions, and branches. Coverage identifies unexecuted code; it does not prove assertions are meaningful or requirements are covered.
7. **Verify and report** — Use existing scripts, report exact commands and results, and mark unavailable layers as NOT RUN or N/A. Never imply that a skipped or unconfigured suite passed.

## Quality requirements

- Test public behavior and contracts, not private implementation details.
- Prefer one clear reason to fail per test and meaningful assertions over assertion count.
- Use descriptive test names that state the scenario and expected outcome.
- Follow Arrange–Act–Assert (or Given–When–Then) where it improves clarity.
- Avoid order dependence, shared mutable state, real network dependencies, arbitrary sleeps, and hidden environmental assumptions.
- Restore mocks, timers, environment variables, and global state after each test.
- Avoid broad snapshots that obscure the behavior being protected.
- Do not add tests that duplicate an existing assertion without adding a distinct regression guarantee.
- Do not weaken or delete a failing test to make a change pass; investigate whether the failure is a product defect, a test defect, or an environment issue.
- Do not add `.only` to committed tests. Skipped tests require an explicit reason and a tracked follow-up; do not use skips to conceal failures.
- Keep test data minimal, valid, and explicit. Prefer factories/builders over opaque, deeply nested fixtures.

## PawHaven conventions

- Use the repository's existing Vitest setup for unit and package-level tests. Do not migrate to Jest or introduce another runner without a demonstrated technical limitation and an approved decision.
- Backend tests use NestJS testing utilities where module wiring or dependency injection is part of the behavior. Preserve the SWC transformer where the package configuration needs emitted decorator metadata.
- Frontend tests use Testing Library and user-observable interactions. Prefer role/name queries and accessible interactions over implementation selectors.
- Playwright is the browser E2E tool. Keep E2E focused on acceptance-critical journeys and use isolated test data.
- Follow the affected package's actual scripts and configuration. Some packages do not expose `test` or `test:cov`; do not invent commands.
- The current PR Unit tests job runs Turbo-affected workspace test scripts. The Accessibility job is a browser check, not a substitute for full product E2E.
- Consult the references below for layer-specific guidance.

## Navigation

- `references/test-quality-standards.md` — quality attributes, assertions, isolation, determinism, mocking
- `references/unit-testing.md` — Vitest, NestJS, React, and package-level unit tests
- `references/integration-testing.md` — module wiring, persistence, service and API boundaries
- `references/e2e-testing.md` — Playwright scope, journeys, data, and environment
- `references/coverage-and-mutation-testing.md` — coverage interpretation, baselines, mutation testing
- `references/test-review-checklist.md` — audit checklist and finding classification

## Boundary

This skill guides test design and review. It does not authorize scope expansion, framework migration, dependency installation, or changes to CI policy by itself. Follow the user's approved scope and repository constraints.
