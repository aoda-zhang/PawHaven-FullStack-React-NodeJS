const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

// The project list lives in `doctor.config.json`; this suite guards the
// periphery that could silently override or orphan it.
const repoRoot = join(__dirname, '..');
const config = JSON.parse(
  readFileSync(join(repoRoot, 'doctor.config.json'), 'utf8'),
);
const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
const workflow = readFileSync(
  join(repoRoot, '.github/workflows/pull-request.yml'),
  'utf8',
);
const reactDoctorAction = readFileSync(
  join(repoRoot, '.github/actions/quality-gate-react-doctor/action.yml'),
  'utf8',
);
const changesAction = readFileSync(
  join(repoRoot, '.github/actions/classify-changes/action.yml'),
  'utf8',
);
const gateSummaryScript = readFileSync(
  join(repoRoot, '.github/scripts/publish-gate-summary.cjs'),
  'utf8',
);

const reactDoctorJob = reactDoctorAction;

const frontendFilter = changesAction.match(/\n {10}frontend:\n((?: {12}- '[^']*'\n)+)/);

test('doctor.config.json declares a non-empty project list', () => {
  assert.ok(Array.isArray(config.projects), 'projects must be an array');
  assert.ok(config.projects.length > 0, 'projects must not be empty');
  for (const project of config.projects) {
    assert.equal(typeof project, 'string');
    assert.ok(project.trim().length > 0, 'project paths must not be blank');
  }
});

test('doctor.config.json enables exactly the three rule overrides', () => {
  assert.deepEqual(config.rules, {
    'react-doctor/no-array-index-as-key': 'error',
    'react-doctor/no-create-object-url-without-revoke': 'error',
    'react-doctor/no-unowned-async-error-clear': 'error',
  });
  assert.deepEqual(
    Object.keys(config).sort(),
    ['$schema', 'ignore', 'projects', 'rules'],
    'no categories, buckets, surfaces or supplyChain config',
  );
});

test('doctor.config.json ignores test and spec files from scanning', () => {
  assert.deepEqual(config.ignore, {
    files: [
      '**/*.test.ts',
      '**/*.test.tsx',
      '**/*.spec.ts',
      '**/*.spec.tsx',
      '**/tests/**',
    ],
  });
});

test('package.json doctor:react defers projects to doctor.config.json', () => {
  const script = pkg.scripts['doctor:react'];
  assert.ok(script, 'doctor:react script is missing');
  assert.doesNotMatch(
    script,
    /--project\b/,
    'doctor:react must not override the configured project list',
  );
  assert.match(script, /--scope\s+full\b/);
  assert.match(script, /react-doctor@0\.9\.12\b/);
});

test('React Doctor action scans every configured project and blocks on errors', () => {
  assert.ok(reactDoctorJob, 'react-doctor job not found in the workflow');
  const project = reactDoctorJob.match(/^\s+project:\s*(.*)$/m);
  assert.ok(
    project,
    "the action must set `project: ''` — omitting it applies the input default `*`",
  );
  const projectValue = project[1].replace(/#.*$/, '').trim();
  assert.ok(
    projectValue === "''" || projectValue === '""',
    `project override must be empty, got ${projectValue}`,
  );
  // `changed` hid the new findings; `full` keeps the whole rule set visible.
  assert.match(reactDoctorJob, /scope:\s*['"]?full['"]?/);
  assert.match(reactDoctorJob, /blocking:\s*['"]?error['"]?/);
  assert.doesNotMatch(
    reactDoctorJob,
    /blocking:\s*['"]?(?:none|warning)['"]?/,
  );
});

test('a config-only change still runs React Doctor', () => {
  assert.ok(frontendFilter, 'changes.frontend filter not found');
  assert.match(frontendFilter[0], /- 'doctor\.config\.json'/);
});

test('Gate treats React Doctor as blocking and leaves OSV/Sonar advisory', () => {
  assert.match(
    gateSummaryScript,
    /\{ name: 'react-doctor', env: 'REACT_DOCTOR' \}/,
  );
  assert.match(workflow, /"react-doctor:\$\{REACT_DOCTOR\}"; do/);
  assert.match(gateSummaryScript, /\{ name: 'osv', env: 'OSV', advisory: true \}/);
});
