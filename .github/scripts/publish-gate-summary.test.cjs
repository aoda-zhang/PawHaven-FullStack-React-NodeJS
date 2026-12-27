const test = require('node:test');
const assert = require('node:assert/strict');
const { readChecks, rootCauses, dependencyBlocks, renderJobDiagnostics, runMetadata } =
  require('./publish-gate-summary.cjs');

const passingEnvironment = {
  GITHUB_EVENT_NAME: 'pull_request',
  PROMOTION_PR: 'false',
  CHANGES: 'success',
  GATE_PREFLIGHT: 'success',
  GATE_CORE: 'success',
  GATE_BUILD: 'success',
  TITLE: 'success',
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
  const lines = renderJobDiagnostics([
    { name: 'Static Analysis', conclusion: 'failure', html_url: 'https://example.test/job/1',
      steps: [{ name: 'Lint changed files', conclusion: 'failure' }] },
    { name: 'Unit Tests', conclusion: 'cancelled', html_url: 'https://example.test/job/2' },
  ]);
  assert.ok(lines.some(line => line.includes('Failed jobs')));
  assert.ok(lines.some(line => line.includes('Lint changed files')));
  assert.ok(lines.some(line => line.includes('Cancelled jobs')));
  assert.ok(lines.some(line => line.includes('Unit Tests')));
});

test('uses the PR head SHA and the Actions run attempt in the summary metadata', () => {
  assert.deepEqual(runMetadata({
    sha: 'merge-sha',
    payload: { pull_request: { head: { sha: 'head-sha' } } },
  }, { GITHUB_RUN_ATTEMPT: '2' }), { attempt: '2', sha: 'head-sha' });
  assert.deepEqual(runMetadata({ sha: 'push-sha', payload: {} }, {}), {
    attempt: '1',
    sha: 'push-sha',
  });
});
