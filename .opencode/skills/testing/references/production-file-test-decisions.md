# Production-file test decision framework

Use this framework before adding, removing, or reorganizing tests. The goal is risk-based confidence in production behavior, not one test file per source file.

## Audit the entire scope
1. Pin the exact base branch and commit SHA.
2. Inventory production source, test files, runner configs, setup files, fixtures, mocks, snapshots, package scripts and CI execution paths.
3. Read every production file and its callers. Filenames and import graphs alone do not reveal contracts.
4. Inspect existing tests, including page/feature tests that exercise a file indirectly.
5. Record a decision for every production file; no file may be silently omitted.

## Required decision vocabulary

| Decision | Meaning |
| --- | --- |
| TEST REQUIRED | Meaningful behavior exists and no existing test proves it. |
| EXISTING TEST SUFFICIENT | Existing tests exercise the production behavior and assert its contract with adequate regression value. |
| TEST REQUIRED BUT MISSING | A specific behavior/branch is unprotected at the correct layer. |
| NO TEST NEEDED | No independent runtime behavior, or the contract is enforced elsewhere; record why and the evidence. |
| NEEDS DESIGN REVIEW | Ownership, expected outcome or correct test boundary is unclear. Resolve the contract first. |

A similarly named test file is not proof. Confirm the production import/render path and assertions. Do not mark NO TEST NEEDED merely because a file is short.

## Decide by responsibility and risk
Usually needs direct or boundary tests:
- Business rules, transformations, DTO mapping, validation, authorization and status transitions.
- Reducers, state machines, cache lifecycle, query/mutation behavior, optimistic updates and rollback.
- Async orchestration, concurrency, cancellation, deduplication, retries, cleanup and resource lifecycle.
- API adapters that validate responses, translate errors or construct requests.
- Components/hooks owning interactions, conditional rendering, loading/error states, navigation, accessibility semantics or side effects.
- Security-sensitive behavior and denied/failure paths.

Usually does not need a dedicated test:
- Type-only declarations/interfaces (use TypeScript compilation and runtime contract tests where applicable).
- Pure re-exports/barrel files.
- Static constants or declarative route metadata with no decision logic, when consumer/router integration is tested.
- Thin composition wrappers proven by a real parent/provider/router integration test.
- Generated files and framework glue with no project-owned behavior.

These are defaults, not blanket exemptions. A constant map may need a test if completeness/mapping correctness is a product contract.

## Select the lowest layer that proves the contract
- Pure unit: deterministic transformations and small isolated rules.
- Component/hook: React behavior, accessible interactions, state transitions and visible feedback. Render the real subject with Testing Library; use userEvent for user actions.
- API/adapter: request method/path/body, response schema parsing and error translation. Mock the HTTP client, not the adapter.
- Integration: collaborating modules, provider wiring, query cache, persistence, HTTP routing or database behavior. Keep PawHaven-owned collaborators real where practical.
- E2E: acceptance-critical browser journeys. State clearly whether APIs/services are real or intercepted.

A single higher-level test may prove multiple source files. Avoid redundant one-test-per-file coverage.

## Test integrity
- Never reimplement production logic in a test-local helper and test the copy.
- Never mock the production subject or branch being claimed.
- Prefer the highest-fidelity dependency that does not make the test unnecessarily large or slow.
- A mock call alone is not proof when the contract is a DTO, cache value, rendered state, response or side effect.
- Test names must not claim more than assertions prove.
- Identify the plausible defect a regression test detects; demonstrate failure against buggy behavior when feasible.
- Use targeted mutation/fault injection selectively for critical rules.
- Never weaken, delete, skip or shorten tests to obtain green.

## Static audit tooling: signals, not verdicts
The repository script can identify unpaired production files, tests without direct production imports, skip/only/todo markers, weak matcher candidates, arbitrary Playwright waits, module mocks, package test scripts and runner configs. These are triage signals only. A higher-level test may cover a source indirectly; a type-only file may not need a test; a matcher or mock may be appropriate. The script must not automatically fail CI or rewrite/delete tests based on heuristics.

## Evidence record
For each production file, record its exact path, responsibility/contract, existing test paths and relevant cases, decision, chosen layer, scenarios, plausible regression detected, and rationale for the smallest adequate design. Record commands and actual execution scope separately from design decisions. File count, assertion count, line coverage and green filtered runs are not test-quality proof.

## External engineering references

These sources inform the principles above; the project-specific decision still depends on PawHaven's contracts and architecture.

- Google Testing Blog, **SMURF: Beyond the Test Pyramid** (2024): balance speed, maintainability, utilization, reliability and fidelity rather than optimizing only test-layer counts. https://testing.googleblog.com/2024/10/smurf-beyond-test-pyramid.html
- Google Testing Blog, **Increase Test Fidelity By Avoiding Mocks** (2024): prefer the highest-fidelity dependency option that remains practical; mocks can hide integration defects. https://testing.googleblog.com/2024/02/increase-test-fidelity-by-avoiding-mocks.html
- Playwright, **Best Practices**: test user-visible behavior, isolate tests, prefer user-facing locators and web-first assertions. https://playwright.dev/docs/best-practices
- Playwright, **Browser Contexts / Isolation**: each test should run independently to avoid state leakage and cascading failures. https://playwright.dev/docs/browser-contexts
- Vitest, **Mocking**: clear or restore mock state between tests. https://main.vitest.dev/guide/mocking
