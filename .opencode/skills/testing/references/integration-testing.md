# Integration testing

Integration tests verify that collaborating components honor their real contracts at a boundary. They should catch defects that isolated unit tests cannot detect, such as incorrect dependency injection, serialization, persistence mapping, or adapter wiring.

## Appropriate targets

- NestJS module/provider wiring and dependency injection.
- Repository and persistence behavior, including queries, constraints, and transactions.
- Internal service adapters and HTTP/RPC boundaries.
- Authentication and authorization integration across guards, strategies, and route handlers.
- Shared schemas and producer/consumer contract compatibility.
- Error mapping and response serialization across module boundaries.

## Design rules

1. Keep the PawHaven components under test real wherever practical.
2. Replace only dependencies outside the integration boundary, such as third-party APIs or external infrastructure that is not part of the test.
3. Use an isolated database, schema, collection, or deterministic repository fixture. Never point tests at production data.
4. Seed only the minimum data required and clean it up reliably.
5. Assert the complete relevant contract: response/status, persisted state, emitted message, or externally visible side effect.
6. Include failure and authorization paths, not only the happy path.
7. Avoid tests that simply re-test a mocked unit or duplicate an existing unit test without proving integration behavior.

## HTTP and NestJS

- Use the configured Nest application bootstrap and an HTTP test client such as Supertest when the HTTP boundary is the subject.
- Exercise routing, pipes/validation, guards, interceptors, exception filters, serialization, and module wiring when relevant.
- Assert status codes, response envelopes, headers, and persistence effects.
- Keep authentication credentials and test identities isolated and explicitly generated.
- Verify denied requests do not mutate state.

## External services and databases

- Do not depend on live third-party APIs in ordinary PR tests.
- Use test containers or a dedicated ephemeral service only when supported and reliable in the repository's CI environment.
- If an external dependency is unavailable, report the integration test as NOT RUN; do not silently replace the integration claim with a unit test.

## Current repository gap

The current test strategy records that `auth-service` has no test suite. Treat this as a known coverage gap to address through the testing initiative, not as an accepted pattern for new services.
