# End-to-end testing

E2E tests verify a user- or API-level journey across a running system. Use them when correctness depends on routing, browser behavior, authentication, multiple services, or a sequence of user actions.

## Scope

- Derive journeys from acceptance criteria and critical product workflows.
- Cover the highest-risk happy path and the most important denied/error path.
- Prefer a small set of high-value journeys over broad, slow duplication of unit and integration assertions.
- Include direct route entry and in-app navigation when route behavior matters.
- Use E2E for behavior that cannot be proven reliably at a lower layer.

## Playwright conventions

- Use the repository's existing Playwright configuration and `pnpm test:e2e` script.
- Use accessible locators (role, label, name) and observable page state.
- Avoid brittle selectors, arbitrary sleeps, and assumptions about test order.
- Use isolated accounts and data. Make setup and cleanup explicit.
- Capture useful traces, screenshots, and logs on failure where the existing configuration supports them.
- Do not let tests share a mutable account, database record, browser context, or port unless execution is serialized.
- Keep tests deterministic across local and CI environments.

## Candidate PawHaven journeys

Select only journeys supported by the current product and test environment:
- submit an animal report and observe its review/publication lifecycle;
- browse an animal and follow or comment where authentication rules apply;
- submit a volunteer application and exercise the review/approval boundary;
- request an animal status change and verify the approval workflow;
- complete an adoption journey where the product flow is implemented and testable.

Do not invent endpoints or assume that a candidate journey is already automated.

## CI truthfulness

The current PR pipeline runs the Accessibility browser check for frontend changes. The documented full Playwright E2E command remains local/on-demand; do not report a full E2E suite as a required PR check unless the workflow is changed and the run is observed.
