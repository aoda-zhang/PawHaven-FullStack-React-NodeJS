const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowsDir = path.join(__dirname, '..', 'workflows');
const actionsDir = path.join(__dirname, '..', 'actions');
const workflow = fs.readFileSync(path.join(workflowsDir, 'pull-request.yml'), 'utf8');
const readAction = (name) => fs.readFileSync(path.join(actionsDir, name, 'action.yml'), 'utf8');

test('root package manifest and lockfile are not generic dependency triggers', () => {
  const classification = readAction('classify-changes');
  const deps = classification.match(/\n\s+deps:\n([\s\S]*?)\n\s+ci:/);
  assert.ok(deps, 'deps path filter should exist');
  assert.doesNotMatch(deps[1], /package\.json|pnpm-lock\.yaml/);
});

test('frontend-only jobs are selected by frontend/UI paths, not generic deps', () => {
  for (const job of ['a11y', 'react-doctor', 'ui-package']) {
    const match = workflow.match(new RegExp('^  ' + job + ':([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)', 'm'));
    assert.ok(match, job + ' job should exist');
    assert.match(match[1], /needs\.changes\.outputs\.frontend == 'true'/);
    assert.doesNotMatch(match[1].split('runs-on:')[0], /outputs\.deps/);
  }
  const catalogue = workflow.match(/^  catalogue:([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(catalogue);
  assert.match(catalogue[1], /outputs\.ui == 'true'/);
  assert.doesNotMatch(catalogue[1].split('runs-on:')[0], /outputs\.deps/);
});

test('code checks lint the diff and use Turbo affected-package filters', () => {
  const staticAction = readAction('quality-static');
  assert.match(staticAction, /git diff --name-only --diff-filter=ACMR -z/);
  assert.match(staticAction, /pnpm exec eslint .*changed_files/);
  for (const task of ['typecheck', 'test', 'build']) {
    const action = task === 'typecheck' ? staticAction : readAction(task === 'test' ? 'quality-unit' : 'quality-build');
    assert.ok(action.includes('turbo run ' + task + ' --filter="...[$' + '{BASE}]"'));
  }
  for (const action of ['quality-static', 'quality-unit', 'quality-build']) assert.doesNotMatch(readAction(action), /pnpm build:libs/);
});

test('the workflow orchestrates jobs through composite actions and keeps the exact Gate check', () => {
  assert.doesNotMatch(workflow, /quality-gate\.yml/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/classify-changes/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/quality-static/);
  const gate = workflow.match(/^  gate:([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(gate, 'Gate job should exist');
  assert.match(gate[1], /name: Gate/);
  assert.match(gate[1], /needs: \[aggregate\]/);
  assert.match(gate[1], /needs\.aggregate\.result/);
  assert.match(gate[1], /!= "success"/);
});

test('the aggregate job checks out the summary helper and loads its default export', () => {
  const aggregate = workflow.match(/^  aggregate:([\\s\\S]*?)(?=^  [a-z][a-z0-9-]*:|^$)/m);
  assert.ok(aggregate, 'aggregate job should exist');
  assert.match(aggregate[1], /name: Aggregate results/);
  assert.ok(aggregate[1].includes('uses: actions/checkout@'));
  assert.ok(aggregate[1].includes("const publishGateSummary = require('./.github/scripts/publish-gate-summary.cjs');"));
  assert.ok(!aggregate[1].includes('const { publishGateSummary } = require'));
});
