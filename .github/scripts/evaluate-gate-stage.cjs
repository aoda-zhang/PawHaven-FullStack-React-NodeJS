const env = process.env;
const stage = process.argv[2];

function check(name, result, required) {
  console.log(`${name}: ${result} (required=${required})`);
  if (required && result !== 'success') {
    console.error(
      `::error::Stage ${stage} blocked: required check '${name}' returned '${result}'.`,
    );
    process.exitCode = 1;
  } else if (
    !required &&
    !['success', 'skipped', 'cancelled'].includes(result)
  ) {
    console.error(
      `::error::Stage ${stage} received unexpected optional result '${result}'.`,
    );
    process.exitCode = 1;
  }
}

if (env.AUTOFIX_DISPATCHED === 'true' && ['core', 'build'].includes(stage)) {
  console.log(
    'ESLint/Prettier fixes were pushed; a fresh Gate Check was dispatched for the updated PR head.',
  );
  process.exit(0);
}

if (env.PROMOTION_PR === 'true') {
  console.log('Develop-to-main promotion: source-branch validation is reused.');
  process.exit(0);
}

switch (stage) {
  case 'preflight':
    check('change classification', env.CHANGES, true);
    check('PR title', env.TITLE, env.EVENT_NAME === 'pull_request');
    check(
      'workflow lint',
      env.WORKFLOW_LINT,
      env.CI === 'true' || env.DEPS === 'true',
    );
    check('dependency review', env.SECURITY, env.EVENT_NAME === 'pull_request');
    break;
  case 'core':
    check('static analysis', env.STATIC, true);
    break;
  case 'build': {
    check('core quality gate', env.CORE_GATE, true);
    const required = env.CODE === 'true' || env.DEPS === 'true';
    check('unit tests', env.UNIT, required);
    check('workspace build', env.BUILD, required);
    break;
  }
  default:
    console.error(`::error::Unknown gate stage '${stage}'.`);
    process.exitCode = 1;
}

if (process.exitCode) {
  console.error(`Stage '${stage}' failed; downstream checks will be blocked.`);
} else {
  console.log(`Stage '${stage}' passed.`);
}
