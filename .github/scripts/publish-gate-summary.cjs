const SUMMARY_MARKER = '<!-- quality-gate-summary -->';
const MAX_ANNOTATIONS = 20;

const CHECK_DEFINITIONS = [
  { name: 'changes', env: 'CHANGES' },
  { name: 'title', env: 'TITLE' },
  { name: 'static', env: 'STATIC' },
  { name: 'unit', env: 'UNIT' },
  { name: 'build', env: 'BUILD' },
  { name: 'workflow-lint', env: 'WORKFLOW_LINT' },
  { name: 'a11y', env: 'A11Y' },
  { name: 'catalogue', env: 'CATALOGUE' },
  { name: 'ui-package', env: 'UI_PACKAGE' },
  { name: 'security', env: 'SECURITY' },
  { name: 'react-doctor', env: 'REACT_DOCTOR' },
  { name: 'osv', env: 'OSV', advisory: true },
  { name: 'sonar', env: 'SONAR', requiredWhen: 'SONAR_REQUIRED' },
];

function readCheckResults(environment = process.env) {
  return CHECK_DEFINITIONS.map(({ name, env, advisory = false, requiredWhen }) => ({
    name,
    result: environment[env] || 'unknown',
    blocking: advisory ? false : requiredWhen ? environment[requiredWhen] === 'true' : true,
  }));
}

function formatCheckStatus(result, blocking) {
  if (result === 'success') return '✅ success';
  if (result === 'failure') return blocking ? '❌ failure' : '⚠️ failure (advisory)';
  if (result === 'cancelled') return blocking ? '🚫 cancelled' : '🚫 cancelled (advisory)';
  if (result === 'skipped') return '⏭️ skipped';
  return `⚠️ ${result || 'unknown'}`;
}

function renderCheckTable(checks) {
  return [
    '| Check | Result |',
    '| --- | --- |',
    ...checks.map(({ name, result, blocking }) =>
      `| ${name} | ${formatCheckStatus(result, blocking)} |`,
    ),
  ];
}

function findBlockingFailures(checks) {
  return checks
    .filter(({ result, blocking }) => blocking && ['failure', 'cancelled'].includes(result))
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
  // Check runs are attached to the PR head, not the synthetic merge commit.
  const ref = context.payload.pull_request?.head.sha ?? context.sha;

  try {
    const annotations = await fetchFailureAnnotations(github, { owner, repo, ref });
    return renderFailureDetails(annotations);
  } catch (error) {
    console.log(`Unable to read check annotations: ${error.message}`);
    return ['_Unable to load file annotations; open the failing check log._'];
  }
}

function renderGateConclusion(checks) {
  const failures = findBlockingFailures(checks);
  return failures.length
    ? `**Gate result: ❌ blocked — ${failures.join(', ')} failed**`
    : '**Gate result: ✅ passed**';
}

async function buildSummaryBody(github, context, environment = process.env) {
  const checks = readCheckResults(environment);
  const failureDetails = await getFailureDetails(github, context);

  return [
    SUMMARY_MARKER,
    '## Quality Gate',
    '',
    ...renderCheckTable(checks),
    '',
    '### Details',
    '',
    ...failureDetails,
    '',
    renderGateConclusion(checks),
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
