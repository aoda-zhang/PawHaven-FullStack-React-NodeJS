const test = require('node:test');
const assert = require('node:assert/strict');
const publishGateSummary = require('./publish-gate-summary.cjs');

function makeGithub({ comments = [], failedChecks = [] } = {}) {
  const calls = { created: [], updated: [], annotations: [] };
  const listForRef = async () => {};
  const listAnnotations = async () => {};
  const listComments = async () => {};
  const github = {
    rest: {
      checks: { listForRef, listAnnotations },
      issues: {
        listComments,
        createComment: async (args) => calls.created.push(args),
        updateComment: async (args) => calls.updated.push(args),
      },
    },
    paginate: async (method, args) => {
      if (method === listForRef) return failedChecks;
      if (method === listAnnotations) {
        calls.annotations.push(args);
        return [{ path: 'apps/backend/example.ts', start_line: 12, message: 'Example failure' }];
      }
      if (method === listComments) return comments;
      throw new Error('Unexpected GitHub API method');
    },
  };
  return { github, calls };
}

function makeContext() {
  return {
    repo: { owner: 'aoda-zhang', repo: 'PawHaven-FullStack-React-NodeJS' },
    payload: { pull_request: { head: { sha: 'head-sha' } } },
    sha: 'fallback-sha',
    issue: { number: 259 },
  };
}

function setResults(overrides = {}) {
  const values = {
    CHANGES: 'success',
    TITLE: 'success',
    STATIC: 'success',
    UNIT: 'success',
    BUILD: 'success',
    WORKFLOW_LINT: 'skipped',
    A11Y: 'skipped',
    CATALOGUE: 'skipped',
    UI_PACKAGE: 'skipped',
    REACT_DOCTOR: 'skipped',
    SECURITY: 'success',
    OSV: 'failure',
    SONAR: 'failure',
    SONAR_REQUIRED: 'false',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) process.env[key] = value;
}

test('creates a sticky PR summary and keeps advisory failures non-blocking', async () => {
  setResults({ STATIC: 'failure' });
  const { github, calls } = makeGithub({
    failedChecks: [{ id: 44, name: 'Lint', conclusion: 'failure' }],
  });

  await publishGateSummary({ github, context: makeContext() });

  assert.equal(calls.created.length, 1);
  assert.equal(calls.updated.length, 0);
  const body = calls.created[0].body;
  assert.match(body, /<!-- quality-gate-summary -->/);
  assert.match(body, /osv \| ⚠️ failure \(advisory\)/);
  assert.match(body, /sonar \| ⚠️ failure \(advisory\)/);
  assert.match(body, /Gate result: ❌ blocked — static failed/);
  assert.match(body, /apps\/backend\/example.ts:12/);
  assert.equal(calls.annotations.length, 1);
});

test('updates the existing sticky summary instead of creating a duplicate', async () => {
  setResults();
  const existing = [{ id: 987, body: 'previous <!-- quality-gate-summary --> comment' }];
  const { github, calls } = makeGithub({ comments: existing });

  await publishGateSummary({ github, context: makeContext() });

  assert.equal(calls.created.length, 0);
  assert.equal(calls.updated.length, 1);
  assert.equal(calls.updated[0].comment_id, 987);
  assert.match(calls.updated[0].body, /Gate result: ✅ passed/);
});
