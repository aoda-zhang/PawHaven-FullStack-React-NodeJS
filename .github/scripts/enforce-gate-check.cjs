const env = process.env;

function fail(message) {
  console.error(`::error::${message}`);
  process.exitCode = 1;
}

function requireCheck(name, result, required) {
  console.log(`${name}: ${result} (required=${required})`);

  if (required) {
    if (result !== 'success') {
      fail(`Required check '${name}' must succeed; got '${result}'.`);
    }
    return;
  }

  if (!['success', 'skipped', 'cancelled'].includes(result)) {
    fail(`Optional check '${name}' returned unexpected result '${result}'.`);
  }
}

if (env.AUTOFIX_DISPATCHED === 'true') {
  console.log(
    'ESLint/Prettier fixes were pushed and a fresh Gate Check was dispatched; this run is superseded.',
  );
  process.exit(0);
}

if (env.PROMOTION_PR === 'true') {
  console.log('Develop-to-main promotion: source-branch validation is reused.');
  process.exit(0);
}

const workflowLintRequired = env.CI === 'true' || env.DEPS === 'true';
const codeChecksRequired = env.CODE === 'true' || env.DEPS === 'true';
const frontendChecksRequired = env.FRONTEND === 'true';
const reactDoctorRequired = env.REACT === 'true' || env.DEPS === 'true';
const catalogueRequired = env.UI === 'true';
const titleRequired = env.GITHUB_EVENT_NAME === 'pull_request';
const securityRequired = env.GITHUB_EVENT_NAME === 'pull_request';
const autofixRequired = env.AUTOFIX_REQUIRED === 'true';

const checks = [
  ['changes', env.CHANGES, true],
  ['preflight-gate', env.GATE_PREFLIGHT, true],
  ['core-gate', env.GATE_CORE, true],
  ['build-gate', env.GATE_BUILD, true],
  ['title', env.TITLE, titleRequired],
  ['ESLint / Prettier auto-fix', env.AUTOFIX, autofixRequired],
  ['workflow-lint', env.WORKFLOW_LINT, workflowLintRequired],
  ['static', env.STATIC, true],
  ['unit', env.UNIT, codeChecksRequired],
  ['build', env.BUILD, codeChecksRequired],
  ['a11y', env.A11Y, frontendChecksRequired],
  ['react-doctor', env.REACT_DOCTOR, reactDoctorRequired],
  ['ui-package', env.UI_PACKAGE, frontendChecksRequired],
  ['catalogue', env.CATALOGUE, catalogueRequired],
  ['security', env.SECURITY, securityRequired],
];

for (const [name, result, required] of checks) {
  requireCheck(name, result, required);
}

// OSV is advisory while the existing dependency backlog is remediated.
console.log(`osv: ${env.OSV} (advisory; does not block merges)`);

if (process.exitCode) {
  console.error(
    'Gate Check blocked: one or more applicable checks were skipped or failed.',
  );
} else {
  console.log(
    'Gate Check passed: all applicable checks succeeded; only non-applicable checks were skipped.',
  );
}
