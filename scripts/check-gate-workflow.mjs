#!/usr/bin/env node
/**
 * Protect the quality-gate dependency graph from accidental coupling.
 *
 * Independent checks must run even when Static Analysis, Unit Tests, or Build
 * fails. Change classification is the only execution prerequisite; preflight and every validation job are independently enforced by the final aggregator.
 * The final Gate Check is the sole aggregator and enforces each applicable
 * result as required or optional according to the changed-area outputs.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = readFileSync(join(root, '.github/workflows/pull-request.yml'), 'utf8');
const staticAction = readFileSync(
  join(root, '.github/actions/quality-gate-static/action.yml'),
  'utf8',
);
const errors = [];

function assert(condition, message) {
  if (!condition) errors.push(message);
}

function jobBlock(name) {
  const jobsStart = workflow.indexOf('\njobs:');
  const startPattern = new RegExp('^  ' + name + ':\\s*$', 'm');
  const match = startPattern.exec(workflow.slice(jobsStart));
  if (!match) return '';
  const start = jobsStart + match.index;
  const next = workflow.slice(start + match[0].length).search(/^  [a-z0-9_-]+:\s*$/m);
  return workflow.slice(start, next < 0 ? workflow.length : start + match[0].length + next);
}

function needsLine(block) {
  return block.match(/^    needs:.*$/m)?.[0] ?? '';
}

function ifLine(block) {
  return block.match(/^    if:.*$/m)?.[0] ?? '';
}

const executionJobs = ['static', 'unit', 'build'];
for (const name of executionJobs) {
  const block = jobBlock(name);
  const needs = needsLine(block);
  const condition = ifLine(block);
  assert(Boolean(block), `Missing execution job '${name}'.`);
  assert(
    /changes/.test(needs) && !/preflight|static|unit|build/.test(needs + condition),
    `'${name}' must not depend on preflight or another validation job.`,
  );
  assert(
    /always\(\)/.test(condition),
    `'${name}' must use always() to avoid implicit skip propagation.`,
  );
  if (name === 'unit' || name === 'build') {
    assert(
      condition.includes(`needs.changes.outputs.code == 'true'`) &&
        condition.includes(`needs.changes.outputs.deps == 'true'`),
      `'${name}' must be scoped to code or dependency changes.`,
    );
  }
}

const independentChecks = [
  ['a11y', 'frontend'],
  ['react-doctor', 'frontend'],
  ['ui-package', 'frontend'],
  ['catalogue', 'ui'],
  ['security', null],
  ['osv', null],
];

for (const [name, scope] of independentChecks) {
  const block = jobBlock(name);
  assert(Boolean(block), `Missing job '${name}'.`);
  const needs = needsLine(block);
  const condition = ifLine(block);
  assert(
    /changes/.test(needs) && !/preflight/.test(needs),
    `'${name}' must depend only on change classification, never on another validation result or preflight.`,
  );
  assert(
    !/static|unit|build/.test(needs + condition),
    `'${name}' is coupled to Static Analysis, Unit Tests, or Build; independent checks must still run when those jobs fail.`,
  );
  assert(
    /always\(\)/.test(condition),
    `'${name}' must use always() so a failed independent job cannot trigger implicit skip propagation.`,
  );
  if (scope) {
    assert(
      condition.includes(`needs.changes.outputs.${scope} == 'true'`),
      `'${name}' must be scoped by changes.outputs.${scope}.`,
    );
  }
}

const aggregator = jobBlock('gate-check');
assert(/always\(\)/.test(ifLine(aggregator)), 'Gate Check must always run as the final aggregator.');
for (const name of ['changes', 'title', 'workflow-lint', 'preflight', 'static', 'unit', 'build', 'a11y', 'react-doctor', 'ui-package', 'catalogue', 'security', 'osv']) {
  assert(
    needsLine(aggregator).length === 0 || new RegExp('^      - ' + name + '$', 'm').test(aggregator),
    `Gate Check must wait for '${name}'.`,
  );
}

const staticSteps = staticAction.split(/^    - name: /m).slice(2);
assert(
  staticAction.includes('id: setup'),
  'Static Analysis setup step must expose an id for downstream outcome checks.',
);
for (const rawStep of staticSteps) {
  const step = rawStep.split(/^    - name: /m)[0];
  const name = step.split('\n', 1)[0];
  assert(
    /if: \$\{\{ always\(\) && steps\.setup\.outcome == 'success'/.test(step),
    `Static Analysis step '${name}' must continue after an earlier independent check fails, but only after setup succeeds.`,
  );
}

if (errors.length) {
  for (const error of errors) console.error(`gate-workflow-check: FAIL — ${error}`);
  process.exit(1);
}

console.log('gate-workflow-check: OK — independent checks are isolated from unrelated failures.');
