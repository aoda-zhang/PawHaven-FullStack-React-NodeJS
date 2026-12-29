const assert = require('node:assert/strict');
const test = require('node:test');

const {
  isReusableFixCommit,
  normalizeSourcePath,
  validateArtifactFiles,
} = require('./publish-pr-autofix.cjs');

const projectRoots = new Set(['packages/ui']);
const filePath = 'packages/ui/src/components/loading/Loading.tsx';
const contentBase64 = Buffer.from('export const loading = true;').toString('base64');

test('accepts a source file inside an affected lint-enabled project', () => {
  const files = validateArtifactFiles(
    [{ path: filePath, content_base64: contentBase64 }],
    projectRoots,
    new Map([[filePath, { type: 'blob', mode: '100644' }]]),
  );

  assert.equal(files.length, 1);
  assert.equal(files[0].path, filePath);
  assert.equal(Buffer.from(files[0].content_base64, 'base64').toString(), 'export const loading = true;');
});

test('rejects traversal and absolute paths in an artifact', () => {
  assert.throws(() => normalizeSourcePath('../outside.ts'), /unsafe or unsupported/);
  assert.throws(() => normalizeSourcePath('/tmp/outside.ts'), /unsafe or unsupported/);
  assert.throws(() => normalizeSourcePath('packages\\ui\\outside.ts'), /unsafe or unsupported/);
});

test('rejects files outside the affected project roots', () => {
  assert.throws(
    () => validateArtifactFiles(
      [{ path: 'apps/backend/src/server.ts', content_base64: contentBase64 }],
      projectRoots,
      new Map([['apps/backend/src/server.ts', { type: 'blob', mode: '100644' }]]),
    ),
    /formatter scope/,
  );
});

test('rejects files outside formatter scope and symlinks', () => {
  assert.equal(normalizeSourcePath('packages/ui/src/config.json'), 'packages/ui/src/config.json');
  assert.throws(
    () => validateArtifactFiles(
      [{ path: 'packages/ui/package.json', content_base64: contentBase64 }],
      projectRoots,
      new Map([['packages/ui/package.json', { type: 'blob', mode: '100644' }]]),
    ),
    /formatter scope/,
  );
  assert.throws(
    () => validateArtifactFiles(
      [{ path: filePath, content_base64: contentBase64 }],
      projectRoots,
      new Map([[filePath, { type: 'blob', mode: '120000' }]]),
    ),
    /regular source file/,
  );
});

test('reuses only an auto-fix commit with the expected parent and tree', () => {
  const commit = {
    parents: [{ sha: 'a'.repeat(40) }],
    tree: { sha: 'b'.repeat(40) },
  };

  assert.equal(isReusableFixCommit(commit, 'a'.repeat(40), 'b'.repeat(40)), true);
  assert.equal(isReusableFixCommit(commit, 'c'.repeat(40), 'b'.repeat(40)), false);
  assert.equal(isReusableFixCommit(commit, 'a'.repeat(40), 'c'.repeat(40)), false);
  assert.equal(
    isReusableFixCommit({ ...commit, parents: [commit.parents[0], commit.parents[0]] }, 'a'.repeat(40), 'b'.repeat(40)),
    false,
  );
});

const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { publishAutoFix } = require('./publish-pr-autofix.cjs');

function createPublisherMock(initialHeadSha) {
  const owner = 'aoda-zhang';
  const repo = 'PawHaven-FullStack-React-NodeJS';
  const expectedHeadSha = 'a'.repeat(40);
  const baseSha = 'b'.repeat(40);
  const currentBaseSha = 'c'.repeat(40);
  const fixedHeadSha = 'd'.repeat(40);
  const filePath = 'packages/ui/src/components/loading/Loading.tsx';
  let currentHeadSha = initialHeadSha;
  const calls = { createCommit: 0, updateRef: 0, dispatch: 0 };

  const workflowRun = {
    path: '.github/workflows/auto-fix.yml',
    event: 'pull_request',
    repository: { full_name: owner + '/' + repo },
    conclusion: 'success',
    head_repository: { full_name: owner + '/' + repo },
    head_sha: expectedHeadSha,
    head_branch: 'feat/loading-global',
    pull_requests: [{ number: 302 }],
  };

  const github = {
    paginate: async () => [{ filename: filePath, status: 'modified' }],
    rest: {
      actions: {
        getWorkflowRun: async () => ({ data: workflowRun }),
        createWorkflowDispatch: async (args) => {
          calls.dispatch += 1;
          calls.dispatchArgs = args;
        },
      },
      pulls: {
        get: async () => ({
          data: {
            state: 'open',
            head: {
              sha: currentHeadSha,
              ref: 'feat/loading-global',
              repo: { full_name: owner + '/' + repo },
            },
            base: { sha: currentBaseSha },
          },
        }),
      },
      repos: {
        getContent: async ({ path: requestedPath }) => {
          if (requestedPath === 'packages/ui/package.json') {
            return {
              data: {
                type: 'file',
                content: Buffer.from(
                  JSON.stringify({ name: '@pawhaven/ui', scripts: { lint: 'eslint src' } }),
                ).toString('base64'),
              },
            };
          }
          const error = new Error('not found');
          error.status = 404;
          throw error;
        },
      },
      git: {
        getCommit: async ({ commit_sha }) => {
          if (commit_sha === expectedHeadSha) {
            return { data: { tree: { sha: 'base-tree-sha' }, parents: [] } };
          }
          if (commit_sha === fixedHeadSha) {
            return {
              data: {
                tree: { sha: 'fixed-tree-sha' },
                parents: [{ sha: expectedHeadSha }],
              },
            };
          }
          throw new Error('Unexpected commit lookup: ' + commit_sha);
        },
        getTree: async () => ({
          data: {
            truncated: false,
            tree: [{ path: filePath, type: 'blob', mode: '100644' }],
          },
        }),
        createBlob: async () => ({ data: { sha: 'fixed-blob-sha' } }),
        createTree: async () => ({ data: { sha: 'fixed-tree-sha' } }),
        createCommit: async () => {
          calls.createCommit += 1;
          return { data: { sha: fixedHeadSha } };
        },
        updateRef: async () => {
          calls.updateRef += 1;
          currentHeadSha = fixedHeadSha;
        },
      },
    },
  };

  return {
    github,
    context: {
      repo: { owner, repo },
      payload: { workflow_run: { id: 123 } },
    },
    calls,
    expectedHeadSha,
    baseSha,
    fixedHeadSha,
    currentBaseSha,
    filePath,
    getCurrentHead: () => currentHeadSha,
  };
}

async function runPublisher(t, mock) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'pawhaven-autofix-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const payloadPath = path.join(directory, 'payload.json');
  writeFileSync(payloadPath, JSON.stringify({
    version: 1,
    changed: true,
    base_sha: mock.baseSha,
    expected_head_sha: mock.expectedHeadSha,
    head_ref: 'feat/loading-global',
    pr_number: 302,
    files: [{
      path: mock.filePath,
      content_base64: Buffer.from('export const loading = true;').toString('base64'),
    }],
  }));
  await publishAutoFix({
    github: mock.github,
    context: mock.context,
    core: { info: () => {} },
    payloadPath,
  });
}

test('publishes the fix and dispatches Gate Check for the new PR head', async (t) => {
  const mock = createPublisherMock('a'.repeat(40));
  await runPublisher(t, mock);

  assert.equal(mock.getCurrentHead(), mock.fixedHeadSha);
  assert.equal(mock.calls.createCommit, 1);
  assert.equal(mock.calls.updateRef, 1);
  assert.equal(mock.calls.dispatch, 1);
  assert.equal(mock.calls.dispatchArgs.inputs.base_sha, mock.currentBaseSha);
  assert.equal(mock.calls.dispatchArgs.inputs.pr_number, '302');
});

test('reuses an already-published matching fix commit on publisher retry', async (t) => {
  const mock = createPublisherMock('d'.repeat(40));
  await runPublisher(t, mock);

  assert.equal(mock.getCurrentHead(), mock.fixedHeadSha);
  assert.equal(mock.calls.createCommit, 0);
  assert.equal(mock.calls.updateRef, 0);
  assert.equal(mock.calls.dispatch, 1);
});
