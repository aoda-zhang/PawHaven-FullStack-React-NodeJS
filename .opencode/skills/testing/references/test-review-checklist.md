# Test review checklist

Use this checklist when reviewing an individual test file, a test change, or an existing suite. Mark each item PASS, GAP, NOT APPLICABLE, or UNVERIFIABLE and cite the file/line and evidence.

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
