const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', 'workflows', 'quality-gate.yml');
const workflow = fs.readFileSync(workflowPath, 'utf8');

test('root package manifest and lockfile are not generic dependency triggers', () => {
  const deps = workflow.match(/\n\s+deps:\n([\s\S]*?)\n\s+ci:/);
  assert.ok(deps, 'deps path filter should exist');
  assert.doesNotMatch(deps[1], /package\.json|pnpm-lock\.yaml/);
});

test('frontend-only jobs are selected by frontend/UI paths, not generic deps', () => {
  const frontendJobs = ['a11y', 'react-doctor', 'ui-package'];
  for (const job of frontendJobs) {
    const match = workflow.match(new RegExp('^  ' + job + ':([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)', 'm'));
    assert.ok(match, job + ' job should exist');
    assert.match(match[1], /needs\.changes\.outputs\.frontend == 'true'/);
    assert.doesNotMatch(match[1].split('runs-on:')[0], /outputs\.deps/);
  }
  const catalogue = workflow.match(/^  catalogue:([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(catalogue);
  assert.match(catalogue[1], /outputs\.ui == 'true'/);
  assert.doesNotMatch(catalogue[1].split('runs-on:')[0], /outputs\.deps/);
});
