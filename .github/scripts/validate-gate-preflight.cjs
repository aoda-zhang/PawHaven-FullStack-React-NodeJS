const env = process.env;

function fail(message) {
  console.error(`::error::${message}`);
  process.exitCode = 1;
}

function requireSuccess(name, result, required = true) {
  console.log(`${name}: ${result} (required=${required})`);
  if (required && result !== 'success') {
    fail(`Preflight check '${name}' must succeed; got '${result}'.`);
    return;
  }
  if (!required && !['success', 'skipped'].includes(result)) {
    fail(`Non-applicable preflight check '${name}' returned unexpected result '${result}'.`);
  }
}

if (env.PROMOTION_PR === 'true') {
  console.log('Develop-to-main promotion: source-branch validation is reused.');
  process.exit(0);
}

const workflowLintRequired = env.CI === 'true' || env.DEPS === 'true';

requireSuccess('changes', env.CHANGES_RESULT);
requireSuccess('title', env.TITLE_RESULT);
requireSuccess('workflow-lint', env.WORKFLOW_LINT_RESULT, workflowLintRequired);

if (process.exitCode) {
  console.error('Preflight blocked: required checks did not complete successfully.');
} else {
  console.log('Preflight passed: all applicable checks succeeded.');
}
