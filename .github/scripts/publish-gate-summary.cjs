const MARKER = '<!-- quality-gate-summary -->';

function renderResult(result, blocking) {
  if (result === 'success') return '✅ success';
  if (result === 'failure') return blocking ? '❌ failure' : '⚠️ failure (advisory)';
  if (result === 'cancelled') return blocking ? '🚫 cancelled' : '🚫 cancelled (advisory)';
  if (result === 'skipped') return '⏭️ skipped';
  return `⚠️ ${result || 'unknown'}`;
}

function buildSummary({ checks, detailLines }) {
  const rows = checks.map(([name, result, blocking]) =>
    `| ${name} | ${renderResult(result, blocking)} |`,
  );
  const failed = checks
    .filter(([, result, blocking]) => blocking && (result === 'failure' || result === 'cancelled'))
    .map(([name]) => name);
  const conclusion = failed.length === 0
    ? '**Gate result: ✅ passed**'
    : `**Gate result: ❌ blocked — ${failed.join(', ')} failed**`;

  return [
    MARKER,
    '## Quality Gate',
    '',
    '| Check | Result |',
    '| --- | --- |',
    ...rows,
    '',
    '### Details',
    '',
    ...detailLines,
    '',
    conclusion,
  ].join('\\n');
}

async function publishGateSummary({ github, context, env = process.env, logger = console }) {
  const MARKER = '<!-- quality-gate-summary -->';
  const { owner, repo } = context.repo;
  const sonarRequired = process.env.SONAR_REQUIRED === 'true';
  const checks = [
    ['changes', process.env.CHANGES, true],
    ['title', process.env.TITLE, true],
    ['static', process.env.STATIC, true],
    ['unit', process.env.UNIT, true],
    ['build', process.env.BUILD, true],
    ['workflow-lint', process.env.WORKFLOW_LINT, true],
    ['a11y', process.env.A11Y, true],
    ['catalogue', process.env.CATALOGUE, true],
    ['ui-package', process.env.UI_PACKAGE, true],
    ['security', process.env.SECURITY, true],
    ['react-doctor', process.env.REACT_DOCTOR, true],
    ['osv', process.env.OSV, false],
    ['sonar', process.env.SONAR, sonarRequired],
  ];
  
  const renderResult = (result, blocking) => {
    if (result === 'success') return '✅ success';
    if (result === 'failure') {
      return blocking ? '❌ failure' : '⚠️ failure (advisory)';
    }
    if (result === 'cancelled') {
      return blocking ? '🚫 cancelled' : '🚫 cancelled (advisory)';
    }
    if (result === 'skipped') return '⏭️ skipped';
    return `⚠️ ${result || 'unknown'}`;
  };
  
  const rows = checks.map(
    ([name, result, blocking]) =>
      `| ${name} | ${renderResult(result, blocking)} |`,
  );
  const failed = checks
    .filter(
      ([, result, blocking]) =>
        blocking && (result === 'failure' || result === 'cancelled'),
    )
    .map(([name]) => name);
  const conclusion =
    failed.length === 0
      ? '**Gate result: ✅ passed**'
      : `**Gate result: ❌ blocked — ${failed.join(', ')} failed**`;
  
  // Check runs attach to the pull request head, not to the merge ref `context.sha`.
  const ref = context.payload.pull_request?.head.sha ?? context.sha;
  let detailLines = [];
  try {
    const checkRuns = await github.paginate(
      github.rest.checks.listForRef,
      { owner, repo, ref, filter: 'latest', per_page: 100 },
    );
    const details = [];
    for (const check of checkRuns.filter(
      (run) => run.conclusion === 'failure',
    )) {
      const annotations = await github.paginate(
        github.rest.checks.listAnnotations,
        { owner, repo, check_run_id: check.id, per_page: 100 },
      );
      for (const annotation of annotations) {
        if (!annotation.path) continue;
        details.push({
          check: check.name,
          path: annotation.path,
          line: annotation.start_line || annotation.end_line || 1,
          message: annotation.message,
        });
      }
    }
    detailLines = details
      .slice(0, 20)
      .map(
        (detail) =>
          `- \`${detail.path}:${detail.line}\` — ${detail.message} (${detail.check})`,
      );
    if (details.length > 20) {
      detailLines.push(`_…and ${details.length - 20} more_`);
    }
  } catch (error) {
    console.log(`Unable to read check annotations: ${error.message}`);
  }
  if (detailLines.length === 0) {
    detailLines = ['_No file annotations; open the failing check log._'];
  }
  
  const body = [
    MARKER,
    '## Quality Gate',
    '',
    '| Check | Result |',
    '| --- | --- |',
    ...rows,
    '',
    '### Details',
    '',
    ...detailLines,
    '',
    conclusion,
  ].join('\n');
  
  const issue_number = context.issue.number;
  const comments = await github.paginate(
    github.rest.issues.listComments,
    { owner, repo, issue_number, per_page: 100 },
  );
  const existing = comments.find(
    (comment) => comment.body && comment.body.includes(MARKER),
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
}

module.exports = { MARKER, renderResult, buildSummary, publishGateSummary };
