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
    /outside the affected workspace projects/,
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
