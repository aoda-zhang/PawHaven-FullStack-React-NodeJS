# Test review checklist

Use this checklist when reviewing an individual test file, a test change, or an existing suite. Mark each item PASS, GAP, NOT APPLICABLE, or UNVERIFIABLE and cite the file/line and evidence.

## Production-file decision audit

For every production source file:
- [ ] Is its responsibility and observable contract understood?
- [ ] Is it behavior-bearing, orchestration, declarative config, type-only or a re-export?
- [ ] Were existing tests inspected rather than matched by filename?
- [ ] Does an existing test exercise the real subject or prove it through a real higher-level boundary?
- [ ] Is one of the five approved decisions recorded?
- [ ] If no dedicated test is needed, is the reason and alternative evidence recorded?
- [ ] If a test is needed, are its contract, layer, scenarios and regression proof specified?

## Behavior

- [ ] Does the test name describe a real scenario and expected behavior?
- [ ] Does it exercise the public contract or user-observable behavior?
- [ ] Is there a plausible regression that would make it fail?
- [ ] Does it avoid coupling to private implementation details?

## Assertions and scenarios

- [ ] Are assertions specific enough to distinguish correct from incorrect outcomes?
- [ ] Are important success, failure, validation, authorization, and boundary cases covered?
- [ ] Are negative side effects checked where relevant?
- [ ] Are snapshots narrow and tied to a meaningful contract?

## Isolation and reliability

- [ ] Can the test run alone and in the full suite?
- [ ] Is state reset and test data isolated?
- [ ] Are clocks, randomness, environment, network, and external services controlled?
- [ ] Does it avoid arbitrary sleeps and order dependence?
- [ ] Are mocks and timers restored?

## Mocking and integration boundaries

- [ ] Are only external boundaries mocked?
- [ ] Is the behavior under test kept real?
- [ ] Does the selected layer prove the requirement without duplicating lower-layer assertions?
- [ ] Are database and service fixtures isolated and cleaned up?

## Maintainability

- [ ] Is setup minimal and readable?
- [ ] Are fixtures explicit and representative?
- [ ] Are there unexplained skips, focused tests, redundant cases, or brittle selectors?
- [ ] Does the test follow the package's existing runner and placement conventions?


## Test integrity and execution proof

- [ ] Does the test import or render the real production subject it claims to cover?
- [ ] Does the test avoid reimplementing production logic in a test-local helper or fake harness?
- [ ] Would a plausible regression or removal of the production behavior make this test fail?
- [ ] Are mocks limited to dependencies outside the behavior under test?
- [ ] Were no assertions, scenarios, steps, or expected outcomes weakened to make the suite pass?
- [ ] Are skipped, focused, todo, conditionally omitted, or no-test-pass configurations explicitly justified and tracked?
- [ ] Are retries/timeouts used for diagnosis rather than to conceal flakiness, and are flaky outcomes visible?
- [ ] Does the report state exact package/suite scope and distinguish filtered runs from full runs?
- [ ] Are CI helper tests and test files outside workspace package roots wired to an actual command and CI job?
- [ ] Are mocked browser tests clearly distinguished from real multi-service E2E coverage?

## Coverage and evidence

- [ ] Are relevant branches covered, not only lines?
- [ ] Are missing coverage reports and unconfigured suites reported honestly?
- [ ] Are coverage thresholds based on a measured package baseline?
- [ ] Is mutation testing considered for critical logic where appropriate?
- [ ] Are exact commands and outcomes recorded?

## Finding categories

- **Good** — behavior-focused, reliable, specific, and valuable regression protection.
- **Weak** — executes code but assertions or scenarios do not prove the stated behavior.
- **Missing coverage** — an important requirement or branch has no test at the appropriate layer.
- **Unreliable** — order-dependent, flaky, environment-dependent, or state-leaking.
- **Redundant** — duplicates existing coverage without adding distinct confidence.

A finding should include severity, file/line, evidence, impact, and a concrete recommendation. Do not turn a subjective preference into a defect without explaining the regression risk.
