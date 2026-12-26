#!/usr/bin/env node
/**
 * Validate the staged GitHub Actions gate graph and its failure semantics.
 * Downstream checks may run only after the build/test gate succeeds.
 * Keep this contract aligned with the staged workflow in main.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = readFileSync(
  join(root, '.github/workflows/pull-request.yml'),
  'utf8',
);
const staticAction = readFileSync(
  join(root, '.github/actions/quality-gate-static/action.yml'),
  'utf8',
);
const stageEvaluator = readFileSync(
  join(root, '.github/scripts/evaluate-gate-stage.cjs'),
  'utf8',
);
const gateEnforcer = readFileSync(
  join(root, '.github/scripts/enforce-gate-check.cjs'),
  'utf8',
);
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
  const next = workflow
    .slice(start + match[0].length)
    .search(/^  [a-z0-9_-]+:\s*$/m);
  return workflow.slice(
    start,
    next < 0 ? workflow.length : start + match[0].length + next,
  );
}

function expressionLine(block, key) {
  const match = block.match(new RegExp('^    ' + key + ':\\s*(.*)$', 'm'));
  if (!match) return null;
  return match[1]
    .trim()
    .replace(/^\$\{\{\s*/, '')
    .replace(/\s*\}\}$/, '')
    .trim();
}

function needsEntries(block) {
  const lines = block.split('\n');
  const index = lines.findIndex((line) => /^    needs:\s*/.test(line));
  if (index < 0) return null;

  const declaration = lines[index].replace(/^    needs:\s*/, '').trim();
  if (declaration.startsWith('[')) {
    if (!declaration.endsWith(']')) return null;
    return declaration
      .slice(1, -1)
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (declaration) return [declaration];

  const entries = [];
  for (let lineIndex = index + 1; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    if (/^    [^ ]/.test(line) || /^  [^ ]/.test(line)) break;
    const item = line.match(/^      -\s*([a-z0-9_-]+)\s*$/);
    if (item) entries.push(item[1]);
    else if (line.trim() && !/^\s+#/.test(line)) break;
  }
  return entries;
}

function sameItems(actual, expected) {
  return (
    actual !== null &&
    actual.length === expected.length &&
    expected.every((item) => actual.includes(item))
  );
}

const coreCondition =
  "always() && needs.gate-core.result == 'success' && " +
  "needs.changes.result == 'success' && " +
  "(needs.changes.outputs.code == 'true' || needs.changes.outputs.deps == 'true')";
const downstreamBase =
  "always() && needs.gate-build.result == 'success' && " +
  "needs.changes.result == 'success'";

const expectedJobs = {
  'gate-preflight': {
    needs: ['changes', 'title', 'workflow-lint', 'security'],
    condition: 'always()',
  },
  static: {
    needs: ['changes', 'gate-preflight'],
    condition:
      "always() && needs.gate-preflight.result == 'success' && " +
      "needs.changes.result == 'success'",
  },
  'gate-core': {
    needs: ['static'],
    condition: 'always()',
  },
  unit: {
    needs: ['changes', 'gate-core'],
    condition: coreCondition,
  },
  build: {
    needs: ['changes', 'gate-core'],
    condition: coreCondition,
  },
  'gate-build': {
    needs: ['changes', 'gate-core', 'unit', 'build'],
    condition: 'always()',
  },
  a11y: {
    needs: ['changes', 'gate-build'],
    condition: downstreamBase + " && needs.changes.outputs.frontend == 'true'",
  },
  'react-doctor': {
    needs: ['changes', 'gate-build'],
    condition:
      downstreamBase +
      " && (needs.changes.outputs.react == 'true' || needs.changes.outputs.deps == 'true')",
  },
  'ui-package': {
    needs: ['changes', 'gate-build'],
    condition: downstreamBase + " && needs.changes.outputs.frontend == 'true'",
  },
  catalogue: {
    needs: ['changes', 'gate-build'],
    condition: downstreamBase + " && needs.changes.outputs.ui == 'true'",
  },
  security: {
    needs: ['changes'],
    condition:
      "always() && github.event_name == 'pull_request' && " +
      "needs.changes.result == 'success'",
  },
  osv: {
    needs: ['changes'],
    condition:
      "always() && (github.event_name == 'pull_request' || " +
      "needs.changes.outputs.deps == 'true') && needs.changes.result == 'success'",
  },
};

Object.entries(expectedJobs).forEach(([name, expected]) => {
  const block = jobBlock(name);
  assert(Boolean(block), 'Missing job "' + name + '".');
  if (!block) return;
  assert(
    sameItems(needsEntries(block), expected.needs),
    'Job "' + name + '" has an invalid or incomplete dependency list.',
  );
  assert(
    expressionLine(block, 'if') === expected.condition,
    'Job "' + name + '" does not have the exact staged-gate condition.',
  );
});

const gateCheck = jobBlock('gate-check');
assert(Boolean(gateCheck), 'Missing job "gate-check".');
if (gateCheck) {
  const required = [
    'changes',
    'title',
    'workflow-lint',
    'security',
    'gate-preflight',
    'static',
    'gate-core',
    'unit',
    'build',
    'gate-build',
    'a11y',
    'react-doctor',
    'ui-package',
    'catalogue',
    'osv',
  ];
  assert(
    sameItems(needsEntries(gateCheck), required),
    'Gate Check must aggregate every stage and downstream job.',
  );
  assert(
    expressionLine(gateCheck, 'if') === 'always()',
    'Gate Check must evaluate after all jobs with exactly always().',
  );
}

assert(
  stageEvaluator.includes("check('core quality gate', env.CORE_GATE, true);"),
  'Build stage must require the core quality gate to succeed.',
);
assert(
  stageEvaluator.includes("check('unit tests', env.UNIT, required);"),
  'Build stage must require unit tests when code/dependency changes apply.',
);
assert(
  stageEvaluator.includes("check('workspace build', env.BUILD, required);"),
  'Build stage must require the workspace build when code/dependency changes apply.',
);
assert(
  gateEnforcer.includes("['build-gate', env.GATE_BUILD, true]"),
  'Final Gate Check must require the build/test gate to succeed.',
);
assert(
  workflow.includes('GATE_BUILD: ' + '$' + '{{ needs.gate-build.result }}'),
  'Final Gate Check must receive the build/test gate result.',
);

const staticSteps = staticAction.split(/^    - /m).slice(1);
assert(
  staticSteps[0] && /^name: Set up the workspace\s*$/m.test(staticSteps[0]),
  'Static Analysis must set up the workspace before running checks.',
);
assert(
  !staticAction.includes('always()'),
  'Static Analysis steps must not override default success() gating.',
);

const buildGatePasses = (status) => {
  if (status.changes !== 'success' || status.core !== 'success') return false;
  if (status.codeRequired) {
    return status.unit === 'success' && status.build === 'success';
  }
  return (
    ['success', 'skipped'].includes(status.unit) &&
    ['success', 'skipped'].includes(status.build)
  );
};

const scenarios = [
  [
    'all required stages pass',
    {
      changes: 'success',
      core: 'success',
      codeRequired: true,
      unit: 'success',
      build: 'success',
    },
    true,
  ],
  [
    'core failure blocks the build gate',
    {
      changes: 'success',
      core: 'failure',
      codeRequired: true,
      unit: 'skipped',
      build: 'skipped',
    },
    false,
  ],
  [
    'unit-test failure blocks the build gate',
    {
      changes: 'success',
      core: 'success',
      codeRequired: true,
      unit: 'failure',
      build: 'success',
    },
    false,
  ],
  [
    'build failure blocks the build gate',
    {
      changes: 'success',
      core: 'success',
      codeRequired: true,
      unit: 'success',
      build: 'failure',
    },
    false,
  ],
  [
    'required unit tests cannot be skipped',
    {
      changes: 'success',
      core: 'success',
      codeRequired: true,
      unit: 'skipped',
      build: 'success',
    },
    false,
  ],
  [
    'required build cannot be skipped',
    {
      changes: 'success',
      core: 'success',
      codeRequired: true,
      unit: 'success',
      build: 'skipped',
    },
    false,
  ],
  [
    'out-of-scope unit and build jobs may be skipped',
    {
      changes: 'success',
      core: 'success',
      codeRequired: false,
      unit: 'skipped',
      build: 'skipped',
    },
    true,
  ],
  [
    'change-classification failure blocks the build gate',
    {
      changes: 'failure',
      core: 'success',
      codeRequired: true,
      unit: 'success',
      build: 'success',
    },
    false,
  ],
];

scenarios.forEach(([name, status, expected]) => {
  assert(
    buildGatePasses(status) === expected,
    'Build-gate scenario failed: ' + name + '.',
  );
});

if (errors.length) {
  errors.forEach((error) => {
    console.error('gate-workflow-check: FAIL — ' + error);
  });
  process.exit(1);
}

console.log(
  'gate-workflow-check: OK — prerequisite and build failures block downstream checks.',
);
