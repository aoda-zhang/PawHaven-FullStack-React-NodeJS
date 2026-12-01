const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const workflowsDir = path.join(__dirname, '..', 'workflows');
const actionsDir = path.join(__dirname, '..', 'actions');
const workflow = fs.readFileSync(path.join(workflowsDir, 'pull-request.yml'), 'utf8');
const readAction = (name) => fs.readFileSync(path.join(actionsDir, name, 'action.yml'), 'utf8');
function getJob(name) {
  const start = workflow.indexOf('  ' + name + ':');
  assert.notEqual(start, -1, name + ' job should exist');
  const rest = workflow.slice(start + 1);
  const next = /\n  [a-z][a-z0-9-]*:/.exec(rest);
  return workflow.slice(start, next ? start + 1 + next.index : workflow.length);
}

test('root package manifest and lockfile are not generic dependency triggers', () => {
  const source = readAction('classify-changes');
  const deps = source.match(/\n\s+deps:\n([\s\S]*?)\n\s+ci:/);
  assert.ok(deps, 'deps path filter should exist');
  assert.doesNotMatch(deps[1], /package\.json|pnpm-lock\.yaml/);
});

test('frontend-only jobs are selected by frontend/UI paths, not generic deps', () => {
  for (const job of ['a11y', 'react-doctor', 'ui-package']) {
    const block = getJob(job);
    assert.match(block, /needs\.changes\.outputs\.frontend == 'true'/);
    assert.doesNotMatch(block.split('runs-on:')[0], /outputs\.deps/);
  }
  const catalogue = getJob('catalogue');
  assert.match(catalogue, /outputs\.ui == 'true'/);
  assert.doesNotMatch(catalogue.split('runs-on:')[0], /outputs\.deps/);
});

test('code checks lint the diff and use Turbo affected-package filters', () => {
  const staticAction = readAction('quality-gate-static');
  assert.match(staticAction, /git diff --name-only --diff-filter=ACMR -z/);
  assert.match(staticAction, /pnpm exec eslint .*changed_files/);
  for (const task of ['typecheck', 'test', 'build']) {
    const action = task === 'typecheck' ? staticAction : readAction(task === 'test' ? 'quality-gate-unit' : 'quality-gate-build');
    assert.ok(action.includes('turbo run ' + task + ' --filter="...[${BASE}]"'));
  }
  for (const action of ['quality-gate-static', 'quality-gate-unit', 'quality-gate-build']) assert.doesNotMatch(readAction(action), /pnpm build:libs/);
});

test('the workflow orchestrates jobs through composite actions and keeps the exact Gate check', () => {
  assert.doesNotMatch(workflow, /quality-gate\.yml/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/classify-changes/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/quality-gate-static/);
  const gate = getJob('gate');
  assert.match(gate, /name: Gate/);
  assert.match(gate, /needs: \[aggregate\]/);
  assert.match(gate, /needs\.aggregate\.result/);
  assert.match(gate, /!= "success"/);
});

test('the aggregate job checks out the summary helper and loads its default export', () => {
  const aggregate = getJob('aggregate');
  assert.match(aggregate, /name: Aggregate results/);
  assert.ok(aggregate.includes('uses: actions/checkout@'));
  assert.ok(aggregate.includes("const publishGateSummary = require('./.github/scripts/publish-gate-summary.cjs');"));
  assert.ok(!aggregate.includes('const { publishGateSummary } = require'));
});
