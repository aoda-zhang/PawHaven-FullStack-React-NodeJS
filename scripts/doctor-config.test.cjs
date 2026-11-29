const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

// `apps/frontend/*` is not a supported glob (React Doctor rejects it as a literal path), so the
// portal is the only project in scope. `packages/i18n` is not React code.
const PROJECTS = ['apps/frontend/portal'];

const repoRoot = join(__dirname, '..');
const config = JSON.parse(
  readFileSync(join(repoRoot, 'doctor.config.json'), 'utf8'),
);
const workflow = readFileSync(
  join(repoRoot, '.github/workflows/quality-gate.yml'),
  'utf8',
);

const reactDoctorJob = workflow.match(
  /\n {2}react-doctor:\n[\s\S]*?(?=\n {2}[a-z][a-zA-Z-]*:\n)/,
);

test('React Doctor config lists only the portal and excludes i18n', () => {
  assert.deepEqual([...config.projects].sort(), [...PROJECTS].sort());
  assert.ok(!config.projects.includes('packages/i18n'));
  assert.ok(!config.projects.includes('packages/shared'));
});

test('React Doctor config overrides exactly one rule and disables nothing', () => {
  assert.deepEqual(Object.keys(config).sort(), [
    '$schema',
    'projects',
    'rules',
  ]);
  for (const key of [
    'categories',
    'ignore',
    'buckets',
    'surfaces',
    'supplyChain',
  ]) {
    assert.equal(
      config[key],
      undefined,
      `doctor.config.json must not set "${key}"`,
    );
  }
  assert.deepEqual(config.rules, {
    'react-doctor/no-array-index-as-key': 'error',
  });
});

test('the React Doctor job scans the same projects and blocks on errors', () => {
  assert.ok(reactDoctorJob, 'react-doctor job not found in the workflow');
  assert.match(
    reactDoctorJob[0],
    new RegExp(`project:\\s*['"]?${PROJECTS.join(',')}['"]?`),
  );
  // `changed` hid the new findings; `full` keeps the whole rule set visible.
  assert.match(reactDoctorJob[0], /scope:\s*['"]?full['"]?/);
  assert.match(reactDoctorJob[0], /blocking:\s*['"]?error['"]?/);
  assert.doesNotMatch(
    reactDoctorJob[0],
    /blocking:\s*['"]?(?:none|warning)['"]?/,
  );
});

test('Gate treats React Doctor as blocking and leaves OSV/Sonar advisory', () => {
  assert.match(
    workflow,
    /\['react-doctor', process\.env\.REACT_DOCTOR, true\]/,
  );
  assert.match(workflow, /"react-doctor:\$\{REACT_DOCTOR\}"; do/);
  assert.match(workflow, /\['osv', process\.env\.OSV, false\]/);
});
