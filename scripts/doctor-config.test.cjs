const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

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

test('React Doctor config keeps the full rule set and scans the portal', () => {
  assert.deepEqual([...config.projects].sort(), ['*', 'apps/frontend/portal']);
  assert.equal(config.rules['react-doctor/no-array-index-as-key'], 'error');
  // Only the one rule is overridden; nothing is ignored and no category is disabled.
  assert.deepEqual(Object.keys(config).sort(), [
    '$schema',
    'projects',
    'rules',
  ]);
  assert.deepEqual(Object.keys(config.rules), [
    'react-doctor/no-array-index-as-key',
  ]);
});

test('the React Doctor job scans the portal and blocks on errors', () => {
  assert.ok(reactDoctorJob, 'react-doctor job not found in the workflow');
  assert.match(
    reactDoctorJob[0],
    /project:\s*['"]?\*,apps\/frontend\/portal['"]?/,
  );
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
