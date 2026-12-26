const SUMMARY_MARKER = '<!-- quality-gate-summary -->';
const MAX_ANNOTATIONS = 20;

const CHECK_DEFINITIONS = [
  { name: 'Change classification', env: 'CHANGES' },
  { name: 'Preflight gate', env: 'GATE_PREFLIGHT' },
  { name: 'Core quality gate', env: 'GATE_CORE' },
  { name: 'Build and test gate', env: 'GATE_BUILD' },
  { name: 'PR title', env: 'TITLE' },
  { name: 'Workflow lint', env: 'WORKFLOW_LINT' },
  { name: 'Static analysis', env: 'STATIC' },
  { name: 'Unit tests', env: 'UNIT' },
  { name: 'Workspace build', env: 'BUILD' },
  { name: 'Accessibility', env: 'A11Y' },
  { name: 'React Doctor', env: 'REACT_DOCTOR' },
  { name: 'UI package contract', env: 'UI_PACKAGE' },
  { name: 'Component catalogue', env: 'CATALOGUE' },
  { name: 'Dependency review', env: 'SECURITY' },
  { name: 'Dependency CVEs (OSV)', env: 'OSV', advisory: true },
];

function isCheckRequired(env, environment) {
  if (environment.PROMOTION_PR === 'true') {
    return false;
  }
  switch (env) {
    case 'TITLE':
      return environment.GITHUB_EVENT_NAME === 'pull_request';
    case 'WORKFLOW_LINT':
      return environment.CI === 'true' || environment.DEPS === 'true';
    case 'UNIT':
    case 'BUILD':
      return environment.CODE === 'true' || environment.DEPS === 'true';
    case 'A11Y':
    case 'UI_PACKAGE':
      return environment.FRONTEND === 'true';
    case 'REACT_DOCTOR':
      return environment.REACT === 'true' || environment.DEPS === 'true';
    case 'CATALOGUE':
      return environment.UI === 'true';
    case 'OSV':
      return false;
    default:
      return true;
  }
}

function readCheckResults(environment = process.env) {
  return CHECK_DEFINITIONS.map(({ name, env, advisory = false }) => ({
    name,
    result: environment[env] || 'unknown',
    blocking: !advisory,
    required: isCheckRequired(env, environment),
  }));
}

function formatCheckStatus(result, blocking, required) {
  if (result === 'success') return '✅ success';
  if (result === 'failure') return blocking ? '❌ failure' : '⚠️ failure (advisory)';
  if (result === 'cancelled') return blocking ? '🚫 cancelled' : '🚫 cancelled (advisory)';
  if (result === 'skipped') return required ? '❌ skipped (required)' : '⏭️ skipped (not applicable)';
  return `⚠️ ${result || 'unknown'}`;
}

function renderCheckTable(checks) {
  return [
    '| Check | Result |',
    '| --- | --- |',
    ...checks.map(({ name, result, blocking, required }) =>
      `| ${name} | ${formatCheckStatus(result, blocking, required)} |`,
    ),
  ];
}

function findBlockingFailures(checks) {
  return checks
    .filter(({ result, blocking, required }) => blocking && result !== 'success' && !(result === 'skipped' && !required))
    .map(({ name }) => name);
}

async function fetchFailureAnnotations(github, { owner, repo, ref }) {
  const failedRuns = await github.paginate(github.rest.checks.listForRef, {
    owner,
    repo,
    ref,
    filter: 'latest',
    per_page: 100,
  });

  const annotations = [];
  for (const run of failedRuns.filter(({ conclusion }) => conclusion === 'failure')) {
    const runAnnotations = await github.paginate(github.rest.checks.listAnnotations, {
      owner,
      repo,
      check_run_id: run.id,
      per_page: 100,
    });

    for (const annotation of runAnnotations) {
      if (!annotation.path) continue;
      annotations.push({
        path: annotation.path,
        line: annotation.start_line || annotation.end_line || 1,
        message: annotation.message,
        checkName: run.name,
      });
    }
  }
  return annotations;
}

function renderFailureDetails(annotations) {
  const lines = annotations.slice(0, MAX_ANNOTATIONS).map(
    ({ path, line, message, checkName }) =>
      `- \`${path}:${line}\` — ${message} (${checkName})`,
  );
  if (annotations.length > MAX_ANNOTATIONS) {
    lines.push(`_…and ${annotations.length - MAX_ANNOTATIONS} more_`);
  }
  return lines.length ? lines : ['_No file annotations; open the failing check log._'];
}

async function getFailureDetails(github, context) {
  const { owner, repo } = context.repo;
  const ref = context.payload.pull_request?.head.sha ?? context.sha;
  try {
    const annotations = await fetchFailureAnnotations(github, { owner, repo, ref });
    return renderFailureDetails(annotations);
  } catch (error) {
    console.log(`Unable to read check annotations: ${error.message}`);
    return ['_Unable to load file annotations; open the failing check log._'];
  }
}

function renderGateConclusion(checks, environment = process.env) {
  if (environment.PROMOTION_PR === 'true') {
    return '**Gate Check: ✅ passed — develop-to-main promotion reuses source-PR validation.**';
  }
  const failures = findBlockingFailures(checks);
  return failures.length
    ? `**Gate Check: ❌ blocked — ${failures.join(', ')} did not pass.**`
    : '**Gate Check: ✅ passed — all applicable required checks succeeded.**';
}

async function buildSummaryBody(github, context, environment = process.env) {
  const checks = readCheckResults(environment);
  const failureDetails = await getFailureDetails(github, context);
  return [
    SUMMARY_MARKER,
    '## Gate Check',
    '',
    ...renderCheckTable(checks),
    '',
    '### Failure details',
    '',
    ...failureDetails,
    '',
    renderGateConclusion(checks, environment),
  ].join('\n');
}

async function findExistingSummaryComment(github, { owner, repo, issue_number }) {
  const comments = await github.paginate(github.rest.issues.listComments, {
    owner,
    repo,
    issue_number,
    per_page: 100,
  });
  return comments.find(({ body }) => body?.includes(SUMMARY_MARKER));
}

async function publishSummaryComment(github, context, body) {
  const { owner, repo } = context.repo;
  const { number: issue_number } = context.issue;
  const existingComment = await findExistingSummaryComment(github, { owner, repo, issue_number });
  if (existingComment) {
    await github.rest.issues.updateComment({
      owner,
      repo,
      comment_id: existingComment.id,
      body,
    });
    return;
  }
  await github.rest.issues.createComment({ owner, repo, issue_number, body });
}

module.exports = async function publishGateSummary({ github, context }) {
  const body = await buildSummaryBody(github, context);
  await publishSummaryComment(github, context, body);
};
