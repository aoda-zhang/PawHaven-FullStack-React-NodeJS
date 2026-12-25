# Test quality standards

A passing test is useful only when it would detect a meaningful regression. Evaluate tests by the confidence they provide, not by file count or assertion count.

## 1. Behavior and contract

- Name the behavior or contract being protected.
- Exercise the public function, component, module, or HTTP boundary that owns the behavior.
- Assert externally observable results: returned values, persisted state, emitted events, rendered content, status codes, headers, or user-visible transitions.
- Avoid assertions on private methods, internal call order, incidental state shape, or implementation-specific selectors unless that detail is itself a contract.

## 2. Assertions

Weak: `expect(result).toBeDefined()` when the requirement is a specific animal status.

Stronger: assert the expected status, fields, side effects, and relevant absence of side effects.

For each assertion, ask:
- Would it fail if the behavior regressed?
- Does it distinguish the expected result from plausible incorrect results?
- Is the assertion tied to a requirement or defect scenario?

Use precise equality for stable contracts and partial matching only when unspecified fields are intentionally irrelevant. Assert both positive and negative behavior when the absence of an action matters (for example, a denied request must not persist a change).

## 3. Scenario coverage

For behavior with meaningful branches, consider:
- expected success;
- invalid input and validation failures;
- missing or unknown resources;
- authorization allowed and denied;
- empty, boundary, and unusual-but-valid values;
- dependency failure, timeout, or unavailable service where the caller must handle it;
- idempotency or duplicate requests where relevant.

Do not mechanically add every category to every test. Select scenarios from the actual contract and risk.

## 4. Isolation and determinism

- A test must pass alone and in the full suite.
- Do not depend on test execution order or data left by another test.
- Control clocks, randomness, environment variables, ports, and external responses.
- Avoid arbitrary sleeps; wait for an observable condition or use controlled timers.
- Reset mocks and mutable state between tests.
- Use isolated database/schema/collection fixtures for persistence tests.

## 5. Mocking boundaries

Mock systems outside the unit's ownership: network clients, third-party APIs, message brokers, filesystem boundaries, and expensive external services.

Do not mock the function or branch whose behavior the test claims to prove. For integration tests, keep the collaborating PawHaven modules real where practical and replace only external dependencies.

## 6. Readability and maintainability

- Use Arrange–Act–Assert or Given–When–Then.
- Keep setup proportional to the behavior under test.
- Prefer descriptive fixture names and small builders.
- Avoid large unrelated fixtures, opaque helper layers, and copy-pasted setup that obscures intent.
- A reader should understand why the test exists without reverse-engineering the production implementation.

## 7. Regression value

Identify a plausible defect that would make the test fail. If no such defect can be described, the test may be redundant or too weak.

For a bug fix, reproduce the defect in a test at the layer where it is observable. The regression test should fail against the buggy behavior and pass with the fix.

## 8. Test smells

Investigate, do not automatically condemn:
- assertions that only check defined/truthy values;
- tests that assert only mock calls and never assert outcomes;
- broad snapshots with no explicit contract;
- excessive mocking of internal collaborators;
- duplicated cases with identical behavior;
- conditional logic inside tests;
- shared mutable fixtures;
- arbitrary timeouts and sleeps;
- skipped/focused tests;
- tests that pass when the relevant production behavior is removed.
