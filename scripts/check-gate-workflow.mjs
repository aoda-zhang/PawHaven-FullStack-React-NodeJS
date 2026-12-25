#!/usr/bin/env node
/**
 * Protect the quality-gate dependency graph from accidental coupling.
 *
 * Execution jobs depend only on change classification. Independent checks
 * must not inherit failures from unrelated validation jobs. The final
 * aggregator must explicitly wait for every required job.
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
  return actual !== null &&
    actual.length === expected.length &&
    expected.every((item) => actual.includes(item));
}

const executionJobs = ['static', 'unit', 'build'];
const expectedConditions = {
  static: "always() && needs.changes.result == 'success'",
  unit: "always() && needs.changes.result == 'success' && (needs.changes.outputs.code == 'true' || needs.changes.outputs.deps == 'true')",
  build: "always() && needs.changes.result == 'success' && (needs.changes.outputs.code == 'true' || needs.changes.outputs.deps == 'true')",
  a11y: "always() && needs.changes.result == 'success' && needs.changes.outputs.frontend == 'true'",
  'react-doctor': "always() && needs.changes.result == 'success' && needs.changes.outputs.frontend == 'true'",
  'ui-package': "always() && needs.changes.result == 'success' && needs.changes.outputs.frontend == 'true'",
  catalogue: "always() && needs.changes.result == 'success' && needs.changes.outputs.ui == 'true'",
  security: "always() && github.event_name == 'pull_request' && needs.changes.result == 'success'",
  osv: "always() && (github.event_name == 'pull_request' || needs.changes.outputs.deps == 'true') && needs.changes.result == 'success'",
};

for (const name of [...executionJobs, 'a11y', 'react-doctor', 'ui-package', 'catalogue', 'security', 'osv']) {
  const block = jobBlock(name);
  assert(Boolean(block), \`Missing job '\${name}'.\`);
  if (!block) continue;

  assert(
    sameItems(needsEntries(block), ['changes']),
    \`'\${name}' must declare exactly needs: [changes] and no other dependencies.\`,
  );
  assert(
    expressionLine(block, 'if') === expectedConditions[name],
    \`'\${name}' must use its complete expected condition; partial or broadened expressions are not allowed.\`,
  );
}

const aggregator = jobBlock('gate-check');
assert(Boolean(aggregator), "Missing job 'gate-check'.");
if (aggregator) {
  const requiredDependencies = [
    'changes', 'title', 'workflow-lint', 'preflight', 'static', 'unit', 'build',
    'a11y', 'react-doctor', 'ui-package', 'catalogue', 'security', 'osv',
  ];
  assert(
    sameItems(needsEntries(aggregator), requiredDependencies),
    'Gate Check must explicitly declare every required dependency, with no missing or additional jobs.',
  );
  assert(
    expressionLine(aggregator, 'if') === 'always()',
    'Gate Check must use exactly always() as the final aggregator condition.',
  );
}

// Parse every YAML step entry, including unnamed run / uses steps.
const stepEntries = staticAction.split(/^    - /m).slice(1);
const setupSteps = stepEntries.filter((step) => /^name: Set up the workspace\s*$/m.test(step));
assert(setupSteps.length === 1, 'Static Analysis must contain exactly one workspace setup step.');
assert(
  /^      id: setup\s*$/m.test(setupSteps[0] ?? ''),
  'Static Analysis setup step must expose the exact id: setup.',
);
assert(
  stepEntries[0] && /^name: Set up the workspace\s*$/m.test(stepEntries[0]),
  'The workspace setup step must be the first composite action step.',
);

for (const [index, rawStep] of stepEntries.entries()) {
  if (index === 0) continue;
  const step = rawStep.split(/\n    - /, 1)[0];
  const name = step.match(/^name: (.*)$/m)?.[1] ?? \`unnamed step \${index + 1}\`;
  const condition = step.match(/^      if: \$\{\{\s*(.*?)\s*\}\}\s*$/m)?.[1]?.trim();
  assert(
    Boolean(condition) &&
      /^always\(\)\s*&&\s*steps\.setup\.outcome\s*==\s*'success'(?:\s*&&\s*\(.+\))?$/.test(condition),
    \`Static Analysis step '\${name}' must have a complete condition that requires setup success.\`,
  );
}

if (errors.length) {
  for (const error of errors) console.error(\`gate-workflow-check: FAIL — \${error}\`);
  process.exit(1);
}

console.log('gate-workflow-check: OK — independent checks are isolated from unrelated failures.');
