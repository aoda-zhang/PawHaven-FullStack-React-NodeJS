const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', 'workflows', 'quality-gate.yml');
const workflow = fs.readFileSync(workflowPath, 'utf8');
const callerWorkflowPath = path.join(__dirname, '..', 'workflows', 'pull-request.yml');
const callerWorkflow = fs.readFileSync(callerWorkflowPath, 'utf8');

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


test('code checks lint the diff and use Turbo affected-package filters', () => {
  assert.match(workflow, /git diff --name-only --diff-filter=ACMR -z/);
  assert.match(workflow, /pnpm exec eslint .*changed_files/);
  for (const task of ['typecheck', 'test', 'build']) {
    assert.ok(workflow.includes('turbo run ' + task + ' --filter="...[${BASE}]"'));
  }
  assert.doesNotMatch(workflow, /run: pnpm (lint|typecheck|test|build)\n/);
  for (const job of ['static', 'unit', 'build']) {
    const match = workflow.match(new RegExp('^  ' + job + ':([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)', 'm'));
    assert.ok(match, job + ' job should exist');
    assert.doesNotMatch(match[1], /pnpm build:libs/);
  }
});


test('the caller exposes the exact standalone Gate required by branch protection', () => {
  assert.match(callerWorkflow, /checks:\n\s+name: PR checks\n\s+uses: \.\/\.github\/workflows\/quality-gate\.yml\n\s+secrets: inherit/);
  const gate = callerWorkflow.match(/^  gate:([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(gate, 'caller Gate job should exist');
  assert.match(gate[1], /name: Gate/);
  assert.match(gate[1], /needs: \[checks\]/);
  assert.ok(gate[1].includes('if: ${{ always() }}'));
  assert.match(gate[1], /needs\.checks\.result/);
  assert.ok(gate[1].includes('CHECKS_RESULT'));
  assert.ok(gate[1].includes('!= "success"'));
});

test('the reusable aggregate checks out the helper and loads its default export', () => {
  const aggregate = workflow.match(/^  aggregate:([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(aggregate, 'reusable aggregate job should exist');
  assert.match(aggregate[1], /name: Aggregate results/);
  assert.ok(aggregate[1].includes('uses: actions/checkout@'));
  assert.ok(aggregate[1].includes("const publishGateSummary = require('./.github/scripts/publish-gate-summary.cjs');"));
  assert.ok(!aggregate[1].includes('const { publishGateSummary } = require'));
});
