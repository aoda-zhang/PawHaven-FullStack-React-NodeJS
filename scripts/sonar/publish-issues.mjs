#!/usr/bin/env node
/**
 * Publishes new SonarCloud issues as a single, refreshed GitHub pull-request comment.
 *
 * Required environment:
 * - SONAR_TOKEN
 * - SONAR_PROJECT_KEY
 * - GITHUB_TOKEN
 * - GITHUB_REPOSITORY
 * - GITHUB_EVENT_PATH
 */
import fs from 'node:fs';

const requiredEnv = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const sonarToken = requiredEnv('SONAR_TOKEN');
const sonarProjectKey = requiredEnv('SONAR_PROJECT_KEY');
const githubToken = requiredEnv('GITHUB_TOKEN');
const repository = requiredEnv('GITHUB_REPOSITORY');
const eventPath = requiredEnv('GITHUB_EVENT_PATH');
const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'));
const pullRequestNumber = event.pull_request?.number;

if (!pullRequestNumber) {
  throw new Error('The GitHub event does not contain a pull request number.');
}

const reportPath = '.scannerwork/report-task.txt';
if (!fs.existsSync(reportPath)) {
  throw new Error(`Sonar scanner report was not found: ${reportPath}`);
}

const report = Object.fromEntries(
  fs.readFileSync(reportPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('='))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);

if (!report.ceTaskUrl) {
  throw new Error('Sonar scanner report does not contain ceTaskUrl.');
}

// The scanner report is a local file. Never use its URL directly as a fetch target.
// Accept only SonarCloud's CE task endpoint, then rebuild the request from a fixed origin.
const reportedTaskUrl = new URL(report.ceTaskUrl);
const sonarCloudOrigin = 'https://sonarcloud.io';
const taskId = reportedTaskUrl.searchParams.get('id');

if (
  reportedTaskUrl.origin !== sonarCloudOrigin ||
  reportedTaskUrl.pathname !== '/api/ce/task' ||
  !taskId ||
  !/^[A-Za-z0-9_-]+$/.test(taskId)
) {
  throw new Error('Sonar scanner report contains an invalid SonarCloud CE task URL.');
}

const ceTaskUrl = new URL('/api/ce/task', sonarCloudOrigin);
ceTaskUrl.searchParams.set('id', taskId);

const requestJson = async (url, options = {}) => {
  const response = await fetch(url, options);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Request failed (HTTP ${response.status}): ${body}`);
  }
  return body ? JSON.parse(body) : null;
};

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const sonarHeaders = { Authorization: `Bearer ${sonarToken}` };

const waitForAnalysis = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const { task } = await requestJson(ceTaskUrl, { headers: sonarHeaders });

    if (task.status === 'SUCCESS') return;
    if (['FAILED', 'CANCELED'].includes(task.status)) {
      throw new Error(`SonarCloud analysis ended with status ${task.status}.`);
    }

    await sleep(5000);
  }

  throw new Error('Timed out waiting for SonarCloud analysis to finish.');
};

const fetchNewIssues = async () => {
  const issues = [];
  const ruleNames = new Map();
  let page = 1;
  let total = 0;

  do {
    const params = new URLSearchParams({
      componentKeys: sonarProjectKey,
      pullRequest: String(pullRequestNumber),
      issueStatuses: 'OPEN,CONFIRMED',
      sinceLeakPeriod: 'true',
      additionalFields: 'rules',
      ps: '500',
      p: String(page),
    });
    const data = await requestJson(
      `https://sonarcloud.io/api/issues/search?${params.toString()}`,
      { headers: sonarHeaders },
    );

    total = data.total || 0;
    issues.push(...(data.issues || []));
    for (const rule of data.rules || []) ruleNames.set(rule.key, rule.name);
    page += 1;
  } while (issues.length < total);

  return { issues, ruleNames };
};

const escapeTableCell = (value) =>
  String(value || 'N/A')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|');

const formatInlineCode = (value) => {
  const content = String(value).replace(/\r?\n/g, ' ');
  const backtickRuns = content.match(/`+/g) || [];
  const delimiter = '`'.repeat(Math.max(0, ...backtickRuns.map((run) => run.length)) + 1);
  const padding = content.startsWith('`') || content.endsWith('`') ? ' ' : '';
  return `${delimiter}${padding}${content}${padding}${delimiter}`;
};

const buildComment = (issues, ruleNames) => {
  const marker = '<!-- sonarcloud-issues -->';
  const pullRequest = String(pullRequestNumber);
  const sonarUrl = new URL('https://sonarcloud.io/project/issues');
  sonarUrl.search = new URLSearchParams({
    id: sonarProjectKey,
    pullRequest,
    issueStatuses: 'OPEN,CONFIRMED',
    sinceLeakPeriod: 'true',
  }).toString();

  const severityOrder = ['BLOCKER', 'CRITICAL', 'MAJOR', 'MINOR', 'INFO'];
  issues.sort((left, right) => {
    const leftRank = severityOrder.indexOf(left.severity);
    const rightRank = severityOrder.indexOf(right.severity);
    return (leftRank < 0 ? severityOrder.length : leftRank) -
      (rightRank < 0 ? severityOrder.length : rightRank);
  });

  const rows = issues.map((issue) => {
    const path = issue.component.split(':').slice(1).join(':') || issue.component;
    const location = `${path}${issue.line ? `:${issue.line}` : ''}`.replace(/\x60/g, '\\`');
    const issueUrl = new URL('https://sonarcloud.io/project/issues');
    issueUrl.search = new URLSearchParams({
      id: sonarProjectKey,
      pullRequest,
      issues: issue.key,
    }).toString();

    return `| ${escapeTableCell(issue.severity)}` +
      ` | ${escapeTableCell(issue.type)}` +
      ` | ${escapeTableCell(ruleNames.get(issue.rule) || issue.rule)}` +
      ` | ${escapeTableCell(issue.message)}` +
      ` | ${location} | [View](${issueUrl}) |`;
  });

  return [
    marker,
    '## SonarCloud issues',
    '',
    'New, open and confirmed findings for this pull request. This comment is refreshed after each SonarCloud analysis.',
    '',
    `**${issues.length}** new issue(s).`,
    '',
    issues.length
      ? '| Severity | Type | Rule | Issue | Location | SonarCloud |\n| --- | --- | --- | --- | --- | --- |\n' + rows.join('\n')
      : 'No new open or confirmed SonarCloud issues were found.',
    '',
    `[Open all new findings in SonarCloud](${sonarUrl})`,
  ].join('\n');
};

const githubApi = `https://api.github.com/repos/${repository}`;
const githubHeaders = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${githubToken}`,
  'X-GitHub-Api-Version': '2022-11-28',
  'Content-Type': 'application/json',
};

const findExistingComment = async () => {
  const comments = [];
  for (let page = 1; ; page += 1) {
    const batch = await requestJson(
      `${githubApi}/issues/${pullRequestNumber}/comments?per_page=100&page=${page}`,
      { headers: githubHeaders },
    );
    comments.push(...batch);
    if (batch.length < 100) break;
  }

  return comments.find((comment) => comment.body?.includes('<!-- sonarcloud-issues -->'));
};

const publishComment = async (body) => {
  const existing = await findExistingComment();
  const endpoint = existing
    ? `${githubApi}/issues/comments/${existing.id}`
    : `${githubApi}/issues/${pullRequestNumber}/comments`;
  const method = existing ? 'PATCH' : 'POST';

  await requestJson(endpoint, {
    method,
    headers: githubHeaders,
    body: JSON.stringify({ body }),
  });

  console.log(
    `SonarCloud issues comment ${existing ? 'updated' : 'created'} for PR #${pullRequestNumber}.`,
  );
};

await waitForAnalysis();
const { issues, ruleNames } = await fetchNewIssues();
await publishComment(buildComment(issues, ruleNames));
console.log(`Published ${issues.length} new SonarCloud issue(s).`);
