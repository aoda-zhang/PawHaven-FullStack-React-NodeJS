const SUMMARY_MARKER = '<!-- quality-gate-summary -->';
const CHECKS = [
  ['Change classification', 'CHANGES'],
  ['Preflight Gate', 'GATE_PREFLIGHT'],
  ['Core Quality Gate', 'GATE_CORE'],
  ['Build and Test Gate', 'GATE_BUILD'],
  ['PR title', 'TITLE'],
  ['ESLint / Prettier auto-fix', 'AUTOFIX'],
  ['Workflow Lint', 'WORKFLOW_LINT'],
  ['Static Analysis', 'STATIC'],
  ['Unit Tests', 'UNIT'],
  ['Workspace Build', 'BUILD'],
  ['Accessibility', 'A11Y'],
  ['React Doctor', 'REACT_DOCTOR'],
  ['UI Package Contract', 'UI_PACKAGE'],
  ['Component Catalogue', 'CATALOGUE'],
  ['Dependency Review', 'SECURITY'],
  ['Dependency CVEs (OSV)', 'OSV', true],
];

function isRequired(env, e) {
  if (e.PROMOTION_PR === 'true') return false;
  switch (env) {
    case 'TITLE':
    case 'SECURITY':
      return e.GITHUB_EVENT_NAME === 'pull_request';
    case 'AUTOFIX':
      return e.AUTOFIX_REQUIRED === 'true';
    case 'WORKFLOW_LINT':
      return e.CI === 'true' || e.DEPS === 'true';
    case 'UNIT':
    case 'BUILD':
      return e.CODE === 'true' || e.DEPS === 'true';
    case 'A11Y':
    case 'UI_PACKAGE':
      return e.FRONTEND === 'true';
    case 'REACT_DOCTOR':
      return e.REACT === 'true' || e.DEPS === 'true';
    case 'CATALOGUE':
      return e.UI === 'true';
    case 'OSV':
      return false;
    default:
      return true;
  }
}

function readChecks(e = process.env) {
  return CHECKS.map(([name, env, advisory = false]) => ({
    name,
    env,
    result: e[env] || 'unknown',
    required: isRequired(env, e),
    blocking: !advisory,
  }));
}

function statusLabel(result, required, blocking) {
  if (result === 'success') return '✅ Passed';
  if (result === 'failure')
    return blocking ? '❌ Failed' : '⚠️ Failed (advisory)';
  if (result === 'cancelled')
    return required
      ? '🚫 Cancelled (required)'
      : '➖ Cancelled (not applicable)';
  if (result === 'skipped')
    return required ? '❌ Skipped (required)' : '➖ Not applicable';
  if (result === 'unknown') return '⚠️ No result reported';
  return '⏳ ' + result;
}

function isBlockingFailure(checks) {
  return checks.some(
    (c) =>
      c.blocking &&
      (c.required
        ? c.result !== 'success'
        : !['success', 'skipped', 'cancelled'].includes(c.result)),
  );
}

function rootCauses(checks) {
  const aggregateGates = new Set([
    'Preflight Gate',
    'Core Quality Gate',
    'Build and Test Gate',
  ]);
  const causes = checks
    .filter(
      (c) =>
        c.blocking &&
        !aggregateGates.has(c.name) &&
        (c.required
          ? c.result !== 'success'
          : !['success', 'skipped', 'cancelled'].includes(c.result)),
    )
    .map((c) => ({ name: c.name, result: c.result }));
  const hasCause = (names) => causes.some((c) => names.includes(c.name));
  const fallbackGates = [
    {
      name: 'Preflight Gate',
      explainedBy: [
        'Change classification',
        'PR title',
        'Workflow Lint',
        'Dependency Review',
      ],
    },
    { name: 'Core Quality Gate', explainedBy: ['Static Analysis'] },
    {
      name: 'Build and Test Gate',
      explainedBy: [
        'Core Quality Gate',
        'Static Analysis',
        'Unit Tests',
        'Workspace Build',
      ],
    },
  ];
  for (const gate of fallbackGates) {
    const check = checks.find((c) => c.name === gate.name);
    if (check && check.result !== 'success' && !hasCause(gate.explainedBy))
      causes.push({ name: gate.name, result: check.result });
  }
  return causes;
}

function dependencyBlocks(e) {
  const blocks = [];
  const include = (env, required = true) => {
    const result = e[env];
    return (
      Boolean(result) &&
      (required
        ? result !== 'success'
        : !['success', 'skipped', 'cancelled'].includes(result))
    );
  };
  if (e.GATE_PREFLIGHT !== 'success') {
    const causes = [
      ['Change classification', 'CHANGES', true],
      ['PR title', 'TITLE', e.GITHUB_EVENT_NAME === 'pull_request'],
      ['Workflow Lint', 'WORKFLOW_LINT', e.CI === 'true' || e.DEPS === 'true'],
      ['Dependency Review', 'SECURITY', e.GITHUB_EVENT_NAME === 'pull_request'],
    ]
      .filter(([, env, required]) => include(env, required))
      .map(([name, env]) => name + ': ' + e[env]);
    if (causes.length) blocks.push({ gate: 'Preflight Gate', causes });
  }
  if (e.GATE_CORE !== 'success' && include('STATIC'))
    blocks.push({
      gate: 'Core Quality Gate',
      causes: ['Static Analysis: ' + e.STATIC],
    });
  if (e.GATE_BUILD !== 'success') {
    const causes = [];
    if (include('GATE_CORE')) causes.push('Core Quality Gate: ' + e.GATE_CORE);
    if (include('UNIT', isRequired('UNIT', e)))
      causes.push('Unit Tests: ' + e.UNIT);
    if (include('BUILD', isRequired('BUILD', e)))
      causes.push('Workspace Build: ' + e.BUILD);
    if (causes.length) blocks.push({ gate: 'Build and Test Gate', causes });
  }
  return blocks;
}

function buildJobUrl(job, context) {
  if (!Number.isSafeInteger(job.id) || !Number.isSafeInteger(context.runId))
    return null;
  try {
    const base = new URL(context.serverUrl);
    if (base.protocol !== 'https:') return null;
    const repositoryPath = [context.repo.owner, context.repo.repo]
      .map(encodeURIComponent)
      .join('/');
    return new URL(
      '/' +
        repositoryPath +
        '/actions/runs/' +
        context.runId +
        '/job/' +
        job.id,
      base.origin,
    ).href;
  } catch {
    return null;
  }
}

function renderJobDiagnostics(jobs, context) {
  const failed = jobs.filter((j) =>
    ['failure', 'timed_out'].includes(j.conclusion),
  );
  const cancelled = jobs.filter((j) => j.conclusion === 'cancelled');
  const lines = [];
  if (failed.length) {
    lines.push('### Failed jobs');
    for (const job of failed) {
      const steps = (job.steps || [])
        .filter((s) => s.conclusion === 'failure')
        .map((s) => s.name);
      const reason = job.conclusion === 'timed_out' ? 'timed out' : 'failed';
      const url = buildJobUrl(job, context);
      lines.push(
        '- **' +
          job.name +
          '** — ' +
          reason +
          (steps.length ? '; failed step: ' + steps.join(', ') : '') +
          (url ? '. [Open job log](' + url + ')' : '.'),
      );
    }
  }
  if (cancelled.length) {
    if (lines.length) lines.push('');
    lines.push('### Cancelled jobs');
    for (const job of cancelled) {
      const url = buildJobUrl(job, context);
      lines.push(
        '- **' +
          job.name +
          '** — cancelled' +
          (url ? '. [Open job](' + url + ')' : '.'),
      );
    }
  }
  return lines.length
    ? lines
    : ['No failed or cancelled jobs in this workflow run.'];
}

async function currentRunJobs(github, context) {
  const response = await github.rest.actions.listJobsForWorkflowRun({
    owner: context.repo.owner,
    repo: context.repo.repo,
    run_id: context.runId,
    filter: 'latest',
    per_page: 100,
  });
  return response.data.jobs || [];
}

function runMetadata(context, e = process.env) {
  return {
    attempt: e.GITHUB_RUN_ATTEMPT || '1',
    sha:
      context.payload.pull_request?.head?.sha ||
      e.AUTOFIX_HEAD_SHA ||
      context.sha,
  };
}

function buildAutoFixHandoffSummary(context, e = process.env) {
  const sha = e.AUTOFIX_HEAD_SHA || context.sha;
  return [
    SUMMARY_MARKER,
    '# Gate Check',
    '',
    '## ESLint / Prettier auto-fix',
    '',
    'Automatic fixes were committed to the PR branch at `' +
      sha.slice(0, 7) +
      '`.',
    'A fresh Gate Check has been dispatched against the updated PR head.',
    'This run is a handoff; the revalidation run owns the final verdict.',
  ].join('\n');
}

async function buildSummary(github, context, e = process.env) {
  if (e.AUTOFIX_DISPATCHED === 'true') {
    return buildAutoFixHandoffSummary(context, e);
  }
  const checks = readChecks(e);
  let jobs = [];
  let jobsError;
  try {
    jobs = await currentRunJobs(github, context);
  } catch (error) {
    jobsError = error.message;
  }
  const blockedStages = dependencyBlocks(e);
  const failureList = rootCauses(checks);
  const blocked = isBlockingFailure(checks);
  const metadata = runMetadata(context, e);
  return [
    SUMMARY_MARKER,
    '# Gate Check',
    '',
    'Run: [#' +
      context.runNumber +
      '](' +
      context.serverUrl +
      '/' +
      context.repo.owner +
      '/' +
      context.repo.repo +
      '/actions/runs/' +
      context.runId +
      ') · Attempt: ' +
      metadata.attempt +
      ' · Commit: ' +
      metadata.sha.slice(0, 7),
    '',
    '| Gate / check | Status |',
    '| --- | --- |',
    ...checks.map(
      (c) =>
        '| ' +
        c.name +
        ' | ' +
        statusLabel(c.result, c.required, c.blocking) +
        ' |',
    ),
    '',
    '## Diagnostics',
    '',
    ...(blockedStages.length
      ? [
          '### Gate dependencies',
          ...blockedStages.map(
            (s) =>
              '- **' +
              s.gate +
              '** was blocked by: ' +
              s.causes.join('; ') +
              '.',
          ),
          '',
        ]
      : []),
    ...renderJobDiagnostics(jobs, context),
    ...(jobsError
      ? ['', '_Could not load current-run job details: ' + jobsError + '_']
      : []),
    '',
    e.PROMOTION_PR === 'true'
      ? '**Gate Check: ✅ Passed.** This develop-to-main promotion reuses source-PR validation.'
      : blocked
        ? '**Gate Check: ❌ Blocked.** Checks rejected by enforcement: ' +
          (failureList.length
            ? failureList.map((f) => f.name + ' (' + f.result + ')').join(', ')
            : 'see failed gate diagnostics') +
          '.'
        : '**Gate Check: ✅ Passed.** All applicable required checks succeeded.',
  ].join('\n');
}

async function publishOptionalComment(
  github,
  context,
  body,
  core,
  e = process.env,
) {
  const issue_number = Number(e.PR_NUMBER || context.issue.number);
  if (!Number.isSafeInteger(issue_number) || issue_number < 1) return;
  const { owner, repo } = context.repo;
  if (context.eventName === 'workflow_dispatch') {
    const pull = await github.rest.pulls.get({
      owner,
      repo,
      pull_number: issue_number,
    });
    const prefix = 'refs/heads/';
    const branch = context.ref.startsWith(prefix)
      ? context.ref.slice(prefix.length)
      : context.ref;
    if (
      pull.data.head.ref !== branch ||
      pull.data.head.sha !== context.sha ||
      pull.data.head.repo?.full_name !== owner + '/' + repo
    ) {
      core.info(
        'Skipping PR summary update because the PR head no longer matches this revalidation run.',
      );
      return;
    }
  }
  try {
    const comments = await github.paginate(github.rest.issues.listComments, {
      owner,
      repo,
      issue_number,
      per_page: 100,
    });
    const existing = comments.find(
      (c) => c.body && c.body.includes(SUMMARY_MARKER),
    );
    if (existing) {
      await github.rest.issues.updateComment({
        owner,
        repo,
        comment_id: existing.id,
        body,
      });
    } else {
      await github.rest.issues.createComment({
        owner,
        repo,
        issue_number,
        body,
      });
    }
  } catch (error) {
    core.warning(
      'Optional PR comment unavailable (common for fork PRs): ' + error.message,
    );
  }
}

module.exports = async function publishGateSummary({ github, context, core }) {
  const body = await buildSummary(github, context);
  await core.summary.addRaw(body).write();
  await publishOptionalComment(github, context, body, core, process.env);
};
module.exports.readChecks = readChecks;
module.exports.rootCauses = rootCauses;
module.exports.dependencyBlocks = dependencyBlocks;
module.exports.renderJobDiagnostics = renderJobDiagnostics;
module.exports.runMetadata = runMetadata;
module.exports.buildAutoFixHandoffSummary = buildAutoFixHandoffSummary;
module.exports.isBlockingFailure = isBlockingFailure;
