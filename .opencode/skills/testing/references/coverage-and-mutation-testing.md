# Coverage and mutation testing

## Coverage metrics

Interpret all four common metrics:
- **Statements** — executable statements reached.
- **Lines** — source lines executed.
- **Functions** — declared functions invoked.
- **Branches** — conditional outcomes exercised.

Branch coverage is especially useful for validation, authorization, and business rules with multiple outcomes. A high line-coverage percentage can still hide untested branches or assertions that do not detect regressions.

## Policy

- Generate coverage using the package's existing `test:cov` script where one exists.
- Compare like with like: same package, include/exclude rules, runner, and report format.
- Establish a baseline before adding or raising thresholds.
- Do not impose a single repository-wide threshold across packages with different responsibilities and test maturity.
- Keep thresholds close to the package configuration when justified by a measured baseline and an agreed policy.
- Prefer preventing coverage regressions in changed code once the baseline and tooling support reliable diff coverage.
- Report packages with no tests or no coverage script explicitly; do not treat missing reports as zero or as success.
- Treat coverage as a diagnostic signal, not a proxy for correctness.

## Mutation testing

Mutation testing changes production expressions or operators deliberately and checks whether tests detect the change. A surviving mutant can reveal a weak assertion or missing scenario.

Use mutation testing selectively:
- prioritize critical business rules, authorization, validation, and status transitions;
- start with a small, targeted scope;
- inspect surviving mutants to distinguish a real test gap from equivalent or unreachable mutations;
- record the mutation scope and result.

Do not add a repository-wide mutation run to every PR by default. First establish tool compatibility, runtime cost, baseline, and ownership. Do not claim PawHaven currently runs mutation testing unless the repository contains and executes that setup.
