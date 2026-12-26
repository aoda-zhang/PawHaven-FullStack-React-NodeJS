#!/usr/bin/env node
/**
 * Enforce the staged quality-gate contract.
 * Preflight gates core validation. Static analysis, unit tests, and build
 * must pass before dependent downstream checks can run. A skipped unit/build
 * job is accepted only when its change scope does not require it.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = readFileSync(join(root, '.github/workflows/pull-request.yml'), 'utf8');
const staticAction = readFileSync(join(root, '.github/actions/quality-gate-static/action.yml'), 'utf8');
const errors = [];

function assert(condition, message) {
  if (!condition) errors.push(message);
}

function jobBlock(name) {
  const jobsStart = workflow.indexOf('\njobs:');
  if (jobsStart < 0) return '';
  const startPattern = new RegExp('^  ' + name + ':\\s*$', 'm');
  const match = startPattern.exec(workflow.slice(jobsStart));
  if (!match) return '';
  const start = jobsStart + match.index;
  const next = workflow.slice(start + match[0].length).search(/^  [a-z0-9_-]+:\s*$/m);
  return workflow.slice(start, next < 0 ? workflow.length : start + match[0].length + next);
}

function expressionLine(block, key) {
  const match = block.match(new RegExp('^    ' + key + ':\\s*(.*)$', 'm'));
  if (!match) return null;
  return match[1].trim().replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '').trim();
}

function needsEntries(block) {
  const lines = block.split('\n');
  const index = lines.findIndex((line) => /^    needs:\s*/.test(line));
  if (index < 0) return null;
  const declaration = lines[index].replace(/^    needs:\s*/, '').trim();
  if (declaration.startsWith('[')) {
    if (!declaration.endsWith(']')) return null;
    return declaration.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean);
  }
  if (declaration) return [declaration];
  const entries = [];
  for (const line of lines.slice(index + 1)) {
    if (/^    [^ ]/.test(line) || /^  [^ ]/.test(line)) break;
    const item = line.match(/^      -\s*([a-z0-9_-]+)\s*$/);
    if (item) entries.push(item[1]);
    else if (line.trim() && !/^\s+#/.test(line)) break;
  }
  return entries;
}

function sameItems(actual, expected) {
  return actual !== null && actual.length === expected.length &&
    expected.every((item) => actual.includes(item));
}

const coreNeeds = ['changes', 'preflight'];
const downstreamNeeds = ['changes', 'preflight', 'static', 'unit', 'build'];
const coreCondition =
  "always() && needs.changes.result == 'success' && needs.preflight.result == 'success'";
const scopedCoreCondition = coreCondition +
  " && (needs.changes.outputs.code == 'true' || needs.changes.outputs.deps == 'true')";
const downstreamBase =
  "always() && needs.changes.result == 'success' && needs.preflight.result == 'success' && " +
  "needs.static.result == 'success' && (needs.unit.result == 'success' || needs.unit.result == 'skipped') && " +
  "(needs.build.result == 'success' || needs.build.result == 'skipped')";

const expectedJobs = {
  static: { needs: coreNeeds, condition: coreCondition },
  unit: { needs: coreNeeds, condition: scopedCoreCondition },
  build: { needs: coreNeeds, condition: scopedCoreCondition },
  a11y: { needs: downstreamNeeds, condition: downstreamBase + " && needs.changes.outputs.frontend == 'true'" },
  'react-doctor': { needs: downstreamNeeds, condition: downstreamBase + " && needs.changes.outputs.frontend == 'true'" },
  'ui-package': { needs: downstreamNeeds, condition: downstreamBase + " && needs.changes.outputs.frontend == 'true'" },
  catalogue: { needs: downstreamNeeds, condition: downstreamBase + " && needs.changes.outputs.ui == 'true'" },
  security: {
    needs: downstreamNeeds,
    condition: "always() && github.event_name == 'pull_request' && needs.changes.result == 'success' && " +
      "needs.preflight.result == 'success' && needs.static.result == 'success' && " +
      "(needs.unit.result == 'success' || needs.unit.result == 'skipped') && " +
      "(needs.build.result == 'success' || needs.build.result == 'skipped')",
  },
  osv: {
    needs: downstreamNeeds,
    condition: "always() && (github.event_name == 'pull_request' || needs.changes.outputs.deps == 'true') && " +
      "needs.changes.result == 'success' && needs.preflight.result == 'success' && " +
      "needs.static.result == 'success' && (needs.unit.result == 'success' || needs.unit.result == 'skipped') && " +
      "(needs.build.result == 'success' || needs.build.result == 'skipped')",
  },
};

for (const [name, expected] of Object.entries(expectedJobs)) {
  const block = jobBlock(name);
  assert(Boolean(block), 'Missing job "' + name + '".');
  if (!block) continue;
  assert(sameItems(needsEntries(block), expected.needs),
    'Job "' + name + '" has an invalid or incomplete dependency list.');
  assert(expressionLine(block, 'if') === expected.condition,
    'Job "' + name + '" does not have the exact prerequisite-gated condition.');
}

const preflight = jobBlock('preflight');
assert(Boolean(preflight), 'Missing job "preflight".');
if (preflight) {
  assert(sameItems(needsEntries(preflight), ['changes', 'workflow-lint']),
    'Preflight must depend exactly on changes and workflow-lint.');
  assert(expressionLine(preflight, 'if') === 'always()',
    'Preflight must evaluate its prerequisite results with always().');
}

const aggregator = jobBlock('gate-check');
assert(Boolean(aggregator), 'Missing job "gate-check".');
if (aggregator) {
  const required = [
    'changes', 'title', 'workflow-lint', 'preflight', 'static', 'unit', 'build',
    'a11y', 'react-doctor', 'ui-package', 'catalogue', 'security', 'osv',
  ];
  assert(sameItems(needsEntries(aggregator), required),
    'Gate Check must explicitly declare every required dependency, with no missing or additional jobs.');
  assert(expressionLine(aggregator, 'if') === 'always()',
    'Gate Check must use exactly always() as the final aggregator condition.');
}

const downstreamCanRun = (s) =>
  s.changes === 'success' &&
  s.preflight === 'success' &&
  s.static === 'success' &&
  ['success', 'skipped'].includes(s.unit) &&
  ['success', 'skipped'].includes(s.build);

const scenarios = [
  ['all required stages pass', { changes: 'success', preflight: 'success', static: 'success', unit: 'success', build: 'success' }, true],
  ['preflight failure blocks downstream', { changes: 'success', preflight: 'failure', static: 'success', unit: 'success', build: 'success' }, false],
  ['static failure blocks downstream', { changes: 'success', preflight: 'success', static: 'failure', unit: 'success', build: 'success' }, false],
  ['unit failure blocks downstream', { changes: 'success', preflight: 'success', static: 'success', unit: 'failure', build: 'success' }, false],
  ['build failure blocks downstream', { changes: 'success', preflight: 'success', static: 'success', unit: 'success', build: 'failure' }, false],
  ['out-of-scope unit/build jobs may be skipped', { changes: 'success', preflight: 'success', static: 'success', unit: 'skipped', build: 'skipped' }, true],
  ['change classification failure blocks downstream', { changes: 'failure', preflight: 'success', static: 'success', unit: 'success', build: 'success' }, false],
];
for (const [name, status, expected] of scenarios) {
  assert(downstreamCanRun(status) === expected, 'Prerequisite scenario failed: ' + name + '.');
}

const steps = staticAction.split(/^    - /m).slice(1);
const setupSteps = steps.filter((step) => /^name: Set up the workspace\s*$/m.test(step));
assert(setupSteps.length === 1, 'Static Analysis must contain exactly one workspace setup step.');
assert(/^      id: setup\s*$/m.test(setupSteps[0] ?? ''),
  'Static Analysis setup step must expose the exact id: setup.');
assert(steps[0] && /^name: Set up the workspace\s*$/m.test(steps[0]),
  'Workspace setup must be the first composite action step.');

for (const [index, rawStep] of steps.entries()) {
  if (index === 0) continue;
  const step = rawStep.split(/\n    - /, 1)[0];
  const name = step.match(/^name: (.*)$/m)?.[1] ?? 'unnamed step ' + (index + 1);
  const condition = step.match(/^      if: \$\{\{\s*(.*?)\s*\}\}\s*$/m)?.[1]?.trim();
  assert(Boolean(condition) &&
    /^always\(\)\s*&&\s*steps\.setup\.outcome\s*==\s*'success'(?:\s*&&\s*\(.+\))?$/.test(condition),
    'Static Analysis step "' + name + '" must require successful workspace setup.');
}

if (errors.length) {
  for (const error of errors) console.error('gate-workflow-check: FAIL — ' + error);
  process.exit(1);
}
console.log('gate-workflow-check: OK — prerequisite failures block dependent validation jobs.');
