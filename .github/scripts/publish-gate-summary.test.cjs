const test = require('node:test');
const assert = require('node:assert/strict');
const {
  readChecks,
  rootCauses,
  dependencyBlocks,
  renderJobDiagnostics,
  runMetadata,
  isBlockingFailure,
  buildAutoFixHandoffSummary,
} = require('./publish-gate-summary.cjs');

const passingEnvironment = {
  GITHUB_EVENT_NAME: 'pull_request',
  PROMOTION_PR: 'false',
  CHANGES: 'success',
  GATE_PREFLIGHT: 'success',
  GATE_CORE: 'success',
  GATE_BUILD: 'success',
  TITLE: 'success',
  AUTOFIX: 'success',
  AUTOFIX_REQUIRED: 'false',
  WORKFLOW_LINT: 'skipped',
  STATIC: 'success',
  UNIT: 'cancelled',
  BUILD: 'cancelled',
  A11Y: 'success',
  REACT_DOCTOR: 'skipped',
  UI_PACKAGE: 'success',
  CATALOGUE: 'skipped',
  SECURITY: 'success',
  OSV: 'success',
  CODE: 'false',
  DEPS: 'false',
  FRONTEND: 'true',
  REACT: 'false',
  UI: 'false',
  CI: 'false',
};

test('does not treat cancelled non-applicable checks as merge blockers', () => {
  const checks = readChecks(passingEnvironment);
  assert.deepEqual(rootCauses(checks), []);
  assert.equal(isBlockingFailure(checks), false);
});

test('reports the failed source check instead of duplicating aggregate gate failures', () => {
  const environment = {
    ...passingEnvironment,
    GATE_CORE: 'failure',
    GATE_BUILD: 'failure',
    STATIC: 'failure',
  };
  assert.deepEqual(rootCauses(readChecks(environment)), [
    { name: 'Static Analysis', result: 'failure' },
  ]);
  assert.deepEqual(dependencyBlocks(environment), [
    { gate: 'Core Quality Gate', causes: ['Static Analysis: failure'] },
    { gate: 'Build and Test Gate', causes: ['Core Quality Gate: failure'] },
  ]);
});

test('shows failed and cancelled jobs as separate diagnostic categories', () => {
  const lines = renderJobDiagnostics(
    [
      {
        id: 101,
        name: 'Static Analysis',
        conclusion: 'failure',
        steps: [{ name: 'Lint changed files', conclusion: 'failure' }],
      },
      { id: 102, name: 'Unit Tests', conclusion: 'cancelled' },
    ],
    {
      serverUrl: 'https://github.com',
      repo: { owner: 'aoda-zhang', repo: 'PawHaven-FullStack-React-NodeJS' },
      runId: 1,
    },
  );
  assert.ok(lines.some((line) => line.includes('Failed jobs')));
  assert.ok(lines.some((line) => line.includes('Lint changed files')));
  assert.ok(lines.some((line) => line.includes('Cancelled jobs')));
  assert.ok(lines.some((line) => line.includes('Unit Tests')));
});

test('uses the PR head SHA and the Actions run attempt in the summary metadata', () => {
  assert.deepEqual(
    runMetadata(
      {
        sha: 'merge-sha',
        payload: { pull_request: { head: { sha: 'head-sha' } } },
      },
      { GITHUB_RUN_ATTEMPT: '2' },
    ),
    { attempt: '2', sha: 'head-sha' },
  );
  assert.deepEqual(runMetadata({ sha: 'push-sha', payload: {} }, {}), {
    attempt: '1',
    sha: 'push-sha',
  });
  assert.deepEqual(
    runMetadata(
      { sha: 'old-sha', payload: {} },
      {
        AUTOFIX_HEAD_SHA: 'new-head-sha',
      },
    ),
    {
      attempt: '1',
      sha: 'new-head-sha',
    },
  );
});

test('renders a distinct handoff summary after fixes are pushed', () => {
  const body = buildAutoFixHandoffSummary(
    { runNumber: 12, sha: 'old-sha' },
    {
      AUTOFIX_HEAD_SHA: '1234567890abcdef',
    },
  );
  assert.match(body, /1234567/);
  assert.match(body, /fresh Gate Check has been dispatched/);
  assert.match(body, /revalidation run owns the final verdict/);
});

test('requires ESLint and Prettier auto-fix only when the PR branch is writable', () => {
  const writablePr = readChecks({
    ...passingEnvironment,
    AUTOFIX_REQUIRED: 'true',
    AUTOFIX: 'success',
  });
  const forkPr = readChecks({
    ...passingEnvironment,
    AUTOFIX_REQUIRED: 'false',
    AUTOFIX: 'skipped',
  });
  const dispatch = readChecks({
    ...passingEnvironment,
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    AUTOFIX_REQUIRED: 'false',
    AUTOFIX: 'skipped',
  });
  assert.equal(writablePr.find((c) => c.env === 'AUTOFIX').required, true);
  assert.equal(forkPr.find((c) => c.env === 'AUTOFIX').required, false);
  assert.equal(dispatch.find((c) => c.env === 'AUTOFIX').required, false);
});

test('requires Dependency Review only for pull request events', () => {
  const pushChecks = readChecks({
    ...passingEnvironment,
    GITHUB_EVENT_NAME: 'push',
    SECURITY: 'skipped',
  });
  const pullRequestChecks = readChecks({
    ...passingEnvironment,
    SECURITY: 'success',
  });
  assert.equal(pushChecks.find((c) => c.env === 'SECURITY').required, false);
  assert.equal(isBlockingFailure(pushChecks), false);
  assert.equal(
    pullRequestChecks.find((c) => c.env === 'SECURITY').required,
    true,
  );
});

test('keeps aggregate gate failures in the verdict and reports unexplained failures', () => {
  const environment = {
    ...passingEnvironment,
    GATE_BUILD: 'failure',
    CODE: 'false',
    DEPS: 'false',
    UNIT: 'skipped',
    BUILD: 'skipped',
  };
  const checks = readChecks(environment);
  assert.equal(isBlockingFailure(checks), true);
  assert.deepEqual(rootCauses(checks), [
    { name: 'Build and Test Gate', result: 'failure' },
  ]);
});

test('rejects unknown results for optional blocking checks just like enforcement', () => {
  const checks = readChecks({
    ...passingEnvironment,
    GITHUB_EVENT_NAME: 'push',
    SECURITY: 'unknown',
  });
  assert.equal(isBlockingFailure(checks), true);
  assert.deepEqual(rootCauses(checks), [
    { name: 'Dependency Review', result: 'unknown' },
  ]);
});

test('includes timed-out jobs in failure diagnostics', () => {
  const lines = renderJobDiagnostics(
    [
      {
        id: 103,
        name: 'Workspace Build',
        conclusion: 'timed_out',
        steps: [{ name: 'Build packages', conclusion: 'success' }],
      },
    ],
    {
      serverUrl: 'https://github.com',
      repo: { owner: 'aoda-zhang', repo: 'PawHaven-FullStack-React-NodeJS' },
      runId: 1,
    },
  );
  assert.ok(lines.some((line) => line.includes('Failed jobs')));
  assert.ok(
    lines.some(
      (line) => line.includes('Workspace Build') && line.includes('timed out'),
    ),
  );
  assert.ok(
    lines.some((line) =>
      line.includes(
        '/aoda-zhang/PawHaven-FullStack-React-NodeJS/actions/runs/1/job/103',
      ),
    ),
  );
});

test('enforcement and stage evaluation accept optional cancellation but reject required cancellation', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path');
  const run = (script, args, overrides) =>
    spawnSync(process.execPath, [path.join(__dirname, script), ...args], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PROMOTION_PR: 'false',
        CHANGES: 'success',
        GATE_PREFLIGHT: 'success',
        GATE_CORE: 'success',
        GATE_BUILD: 'success',
        TITLE: 'success',
        AUTOFIX: 'skipped',
        WORKFLOW_LINT: 'success',
        STATIC: 'success',
        UNIT: 'success',
        BUILD: 'success',
        A11Y: 'success',
        REACT_DOCTOR: 'success',
        UI_PACKAGE: 'success',
        CATALOGUE: 'success',
        SECURITY: 'success',
        CODE: 'false',
        DEPS: 'false',
        FRONTEND: 'false',
        REACT: 'false',
        UI: 'false',
        CI: 'false',
        EVENT_NAME: 'push',
        GITHUB_EVENT_NAME: 'push',
        ...overrides,
      },
    });
  const optionalEnforcement = run('enforce-gate-check.cjs', [], {
    TITLE: 'cancelled',
    SECURITY: 'cancelled',
    WORKFLOW_LINT: 'cancelled',
    UNIT: 'cancelled',
    BUILD: 'cancelled',
  });
  assert.equal(optionalEnforcement.status, 0, optionalEnforcement.stderr);
  assert.equal(
    run('enforce-gate-check.cjs', [], { STATIC: 'cancelled' }).status,
    1,
  );
  assert.equal(
    run('enforce-gate-check.cjs', [], {
      AUTOFIX_DISPATCHED: 'true',
      STATIC: 'skipped',
      GATE_CORE: 'success',
    }).status,
    0,
  );

  const optionalStage = run('evaluate-gate-stage.cjs', ['preflight'], {
    EVENT_NAME: 'push',
    TITLE: 'cancelled',
    SECURITY: 'cancelled',
    WORKFLOW_LINT: 'cancelled',
  });
  assert.equal(optionalStage.status, 0, optionalStage.stderr);
  const requiredStage = run('evaluate-gate-stage.cjs', ['preflight'], {
    EVENT_NAME: 'pull_request',
    TITLE: 'cancelled',
    SECURITY: 'success',
  });
  assert.equal(requiredStage.status, 1);
});

test('builds diagnostic links from the trusted run context rather than job-provided URLs', () => {
  const lines = renderJobDiagnostics(
    [
      {
        id: 104,
        name: 'Untrusted Job',
        conclusion: 'failure',
        html_url: 'https://attacker.example/job/1',
      },
    ],
    {
      serverUrl: 'https://github.com',
      repo: { owner: 'aoda-zhang', repo: 'PawHaven-FullStack-React-NodeJS' },
      runId: 1,
    },
  );
  assert.ok(lines.some((line) => line.includes('Untrusted Job')));
  assert.ok(lines.some((line) => line.includes('/actions/runs/1/job/104')));
  assert.ok(!lines.some((line) => line.includes('attacker.example')));
});
