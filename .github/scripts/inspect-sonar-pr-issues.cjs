const { appendFileSync, readFileSync, existsSync } = require('node:fs');

const token = process.env.SONAR_TOKEN;
const projectKey = process.env.SONAR_PROJECT_KEY;
const pullRequest = process.env.PR_NUMBER;
if (!token || !projectKey || !pullRequest) {
  throw new Error('SONAR_TOKEN, SONAR_PROJECT_KEY and PR_NUMBER are required.');
}

const reportPath = '.scannerwork/report-task.txt';
if (!existsSync(reportPath)) {
  throw new Error('Sonar scanner report was not found: ' + reportPath);
}
const report = Object.fromEntries(
  readFileSync(reportPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('='))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);
const taskUrl = new URL(report.ceTaskUrl || 'https://invalid.invalid');
const taskId = taskUrl.searchParams.get('id');
if (
  taskUrl.origin !== 'https://sonarcloud.io' ||
  taskUrl.pathname !== '/api/ce/task' ||
  !taskId ||
  !/^[A-Za-z0-9_-]+$/.test(taskId)
) {
  throw new Error('Sonar scanner report contains an invalid CE task URL.');
}

const headers = { Authorization: 'Bearer ' + token };
async function requestJson(url) {
  const response = await fetch(url, { headers });
  const body = await response.text();
  if (!response.ok) {
    throw new Error('SonarCloud API returned HTTP ' + response.status + ': ' + body);
  }
  return body ? JSON.parse(body) : null;
}

async function waitForAnalysis() {
  const url = new URL('/api/ce/task', 'https://sonarcloud.io');
  url.searchParams.set('id', taskId);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const result = await requestJson(url);
    if (result.task.status === 'SUCCESS') return;
    if (['FAILED', 'CANCELED'].includes(result.task.status)) {
      throw new Error('SonarCloud analysis ended with ' + result.task.status + '.');
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error('Timed out waiting for SonarCloud analysis.');
}

async function fetchIssues() {
  const issues = [];
  const rules = new Map();
  for (let page = 1, total = 0; page === 1 || issues.length < total; page += 1) {
    const params = new URLSearchParams({
      componentKeys: projectKey,
      pullRequest: String(pullRequest),
      issueStatuses: 'OPEN,CONFIRMED',
      sinceLeakPeriod: 'true',
      additionalFields: 'rules',
      ps: '500',
      p: String(page),
    });
    const data = await requestJson(
      'https://sonarcloud.io/api/issues/search?' + params.toString(),
    );
    total = data.total || 0;
    issues.push(...(data.issues || []));
    for (const rule of data.rules || []) rules.set(rule.key, rule.name);
  }
  return issues.map((issue) => ({
    key: issue.key,
    severity: issue.severity,
    type: issue.type,
    rule: rules.get(issue.rule) || issue.rule,
    message: issue.message,
    file: issue.component.split(':').slice(1).join(':') || issue.component,
    line: issue.line || null,
    status: issue.issueStatus || issue.status,
    impacts: issue.impacts || [],
  }));
}

(async () => {
  await waitForAnalysis();
  const issues = await fetchIssues();
  console.log('SONARCLOUD_NEW_CODE_ISSUES=' + JSON.stringify(issues, null, 2));
  const rows = issues.map((issue) =>
    '| ' + issue.severity + ' | ' + issue.type + ' | ' + issue.rule +
    ' | ' + String(issue.message).replace(/\|/g, '\\|') +
    ' | ' + issue.file + (issue.line ? ':' + issue.line : '') + ' |',
  );
  const summary = [
    '## SonarCloud new-code issues (diagnostic)',
    '',
    'Found **' + issues.length + '** open/confirmed issue(s) for PR #' + pullRequest + '.',
    '',
    issues.length
      ? '| Severity | Type | Rule | Message | Location |\n| --- | --- | --- | --- | --- |\n' + rows.join('\n')
      : 'No new open or confirmed issues were returned by the API.',
  ].join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

// Temporary diagnostic helper; removed after the PR's SonarCloud findings are resolved.
