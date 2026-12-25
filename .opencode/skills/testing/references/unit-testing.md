# Unit testing

Unit tests verify a small unit of behavior with collaborators controlled at the boundary. In PawHaven, use the test runner and conventions already configured by the owning package.

## Vitest conventions

- Use the package's existing `vitest.config.ts` and package scripts.
- Do not introduce a second runner or duplicate configuration.
- Keep tests co-located with source where that is the established package convention; follow page-slice test placement for Portal pages.
- Use `vi.fn`, `vi.spyOn`, and `vi.mock` deliberately. Restore or clear mocks according to their lifecycle.
- Prefer explicit typed fixtures and stable test data.
- Avoid relying on global test state unless the package's setup intentionally provides it.

## NestJS services and providers

- Test the public provider/service method through its normal dependency contract.
- Use `Test.createTestingModule` when Nest dependency injection, module metadata, guards, pipes, interceptors, or provider wiring matters.
- Supply controlled providers for external collaborators. Keep the subject under test real.
- Verify returned values and observable side effects, not only that a collaborator was called.
- Cover thrown Nest exceptions and error translation when they are part of the contract.
- Preserve the package's SWC-based Vitest transformer when decorator metadata is required; the default esbuild transformer may not emit Nest's `design:paramtypes`.
- Do not require a Nest testing module for pure functions that can be tested directly.

## React components and hooks

- Use Testing Library to render the component and interact as a user would.
- Query by accessible role and name, label, or visible text. Avoid querying component internals or CSS classes.
- Use `userEvent` for realistic interactions when available in the package.
- Assert rendered state, accessible feedback, navigation, and relevant API boundary behavior.
- Cover loading, empty, success, validation, and error states when the component owns those states.
- Mock the API boundary or browser integration, not the component's state transitions.
- Do not use a unit test to claim that the full browser journey or server integration works.

## Utilities and business logic

- Prefer direct input/output tests for pure functions.
- Use table-driven tests when multiple inputs exercise the same rule without obscuring the scenario.
- Include boundary values around thresholds, date/time edges, empty collections, and malformed data when applicable.
- Test immutability and side effects only when they are part of the function's contract.

## Review question

Could this unit test still pass if the production behavior it is meant to protect were removed or broken? If yes, strengthen the assertion or choose a higher test layer.
