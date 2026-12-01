const test = require('node:test');
const assert = require('node:assert/strict');
const publishGateSummary = require('./publish-gate-summary.cjs');

function createGithubClient({ comments = [], failedChecks = [] } = {}) {
  const calls = { created: [], updated: [], annotations: [] };
  const methods = {
    listForRef: async () => {},
    listAnnotations: async () => {},
    listComments: async () => {},
  };
  const github = {
    rest: {
      checks: {
        listForRef: methods.listForRef,
        listAnnotations: methods.listAnnotations,
      },
      issues: {
        listComments: methods.listComments,
        createComment: async (args) => calls.created.push(args),
        updateComment: async (args) => calls.updated.push(args),
      },
    },
    paginate: async (method, args) => {
      if (method === methods.listForRef) return failedChecks;
      if (method === methods.listAnnotations) {
        calls.annotations.push(args);
        return [{
          path: 'apps/backend/example.ts',
          start_line: 12,
          message: 'Example failure',
        }];
      }
      if (method === methods.listComments) return comments;
      throw new Error('Unexpected GitHub API method');
    },
  };
  return { github, calls };
}

function createPullRequestContext() {
  return {
    repo: { owner: 'aoda-zhang', repo: 'PawHaven-FullStack-React-NodeJS' },
    payload: { pull_request: { head: { sha: 'head-sha' } } },
    sha: 'fallback-sha',
    issue: { number: 259 },
  };
}

function setCheckResults(overrides = {}) {
  const defaults = {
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
  };
  for (const [name, value] of Object.entries({ ...defaults, ...overrides })) {
    process.env[name] = value;
  }
}

test('creates a sticky summary and treats advisory failures as non-blocking', async () => {
  setCheckResults({ STATIC: 'failure' });
  const { github, calls } = createGithubClient({
    failedChecks: [{ id: 44, name: 'Lint', conclusion: 'failure' }],
  });

  await publishGateSummary({ github, context: createPullRequestContext() });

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
  setCheckResults();
  const existingComment = [{ id: 987, body: 'previous <!-- quality-gate-summary --> comment' }];
  const { github, calls } = createGithubClient({ comments: existingComment });

  await publishGateSummary({ github, context: createPullRequestContext() });

  assert.equal(calls.created.length, 0);
  assert.equal(calls.updated.length, 1);
  assert.equal(calls.updated[0].comment_id, 987);
  assert.match(calls.updated[0].body, /Gate result: ✅ passed/);
});

test('makes SonarQube failures blocking only when explicitly required', async () => {
  setCheckResults({ SONAR: 'failure', SONAR_REQUIRED: 'true' });
  const { github, calls } = createGithubClient();

  await publishGateSummary({ github, context: createPullRequestContext() });

  assert.match(calls.created[0].body, /sonar \| ❌ failure/);
  assert.match(calls.created[0].body, /Gate result: ❌ blocked — sonar failed/);
});

test('reports annotation lookup errors without preventing summary publication', async () => {
  setCheckResults();
  const { github, calls } = createGithubClient();
  github.paginate = async (method) => {
    if (method === github.rest.checks.listForRef) throw new Error('Checks API unavailable');
    return [];
  };

  await publishGateSummary({ github, context: createPullRequestContext() });

  assert.equal(calls.created.length, 1);
  assert.match(calls.created[0].body, /Unable to load file annotations/);
});
