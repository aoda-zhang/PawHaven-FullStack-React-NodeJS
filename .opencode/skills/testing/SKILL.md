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
7. **Audit every production file before changing a suite** — Build a source-to-test inventory, then make an evidence-based test decision for each production file. A test file is not required one-to-one when a higher-level test already proves the contract; record that evidence explicitly.
8. **Verify and report** — Use existing scripts, report exact commands and results, and mark unavailable layers as NOT RUN or N/A. Never imply that a skipped or unconfigured suite passed.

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


## Test integrity — mandatory, not optional

A test is not acceptable merely because it passes. It must execute the production behavior it claims to protect and distinguish correct behavior from plausible regressions.

- **Exercise the real subject.** Import the production function/service or render the real component/hook. Never copy the production transformation, validation, decision tree, or state transition into a test-local helper and then test that copy. Test fixtures may construct inputs; they must not reimplement the expected production behavior.
- **Prove the test is connected.** Ask: if the production implementation were removed, bypassed, or changed to a plausible wrong result, would this test fail? If not, the test is not valid evidence for that behavior.
- **Do not replace the subject with a fake harness.** A small harness is valid only when the harness itself is the subject. When claiming to test a PawHaven page, form, hook, API, or service, exercise that production entry point.
- **Never weaken tests to obtain a green run.** Do not delete or skip cases, remove assertions, shorten user flows, omit negative paths, loosen expected values, mock the subject, or change expected results to match implementation without verifying the product contract.
- **Preserve failure evidence.** On failure, first reproduce and classify it as product defect, test defect, environment/infrastructure issue, or flake. Fix the underlying cause. If a test is genuinely invalid, document why and replace it with equal-or-stronger behavior coverage before removing it.
- **Do not hide discovery or execution gaps.** Treat `--passWithNoTests`, conditional skips, `.skip`, `.todo`, `.only`, broad test exclusions, retries, and timeout increases as audit signals. Any intentional exception needs a reason, owner, expiry/follow-up, and visible reporting. A filtered test run must never be described as a full package or repository run.
- **Verify the test itself.** For regression tests, demonstrate that the test fails against the buggy behavior and passes with the fix when feasible. For high-risk logic, consider a targeted mutation or deliberate fault injection to prove the assertion detects the defect.
- **Report exact scope.** Record the command, package, test files/cases discovered, passed/failed/skipped/flaky counts, and any warnings. Distinguish affected-package CI from a full-workspace run; distinguish mocked browser journeys from real service E2E.

## Production-file test decision — mandatory

Review every production source file in scope. For each, record its responsibility, observable contract, existing test evidence, decision, layer, scenarios and rationale. Use references/production-file-test-decisions.md.

Decisions: **TEST REQUIRED**, **EXISTING TEST SUFFICIENT**, **TEST REQUIRED BUT MISSING**, **NO TEST NEEDED**, or **NEEDS DESIGN REVIEW**. State evidence and rationale for every decision. A test may cover multiple files through a real user journey; a matching filename is not proof. Never add low-value tests just to increase file count or coverage.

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
- `references/production-file-test-decisions.md` — file-by-file decision framework

## Boundary

This skill guides test design and review. It does not authorize scope expansion, framework migration, dependency installation, or changes to CI policy by itself. Follow the user's approved scope and repository constraints.
