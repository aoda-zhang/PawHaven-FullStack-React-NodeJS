const {
  appendFileSync,
  closeSync,
  constants,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const baseSha = process.env.BASE_SHA;
const expectedHeadSha = process.env.EXPECTED_HEAD_SHA;
const prHeadRef = process.env.PR_HEAD_REF;
const prNumber = process.env.PR_NUMBER;
const gitExecutable = '/usr/bin/git';
const formatExtensions = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.json', '.jsonc', '.json5', '.md', '.mdx', '.yaml', '.yml',
  '.css', '.scss', '.html', '.svg',
]);

function run(executable, args, options = {}) {
  const result = spawnSync(executable, args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    const detail = options.capture
      ? (result.stderr || result.stdout || '').trim()
      : '';
    throw new Error(
      executable + ' exited with status ' + result.status +
      (detail ? ': ' + detail : ''),
    );
  }
  return result;
}

function git(args, options = {}) {
  return run(gitExecutable, args, { ...options, capture: options.capture !== false });
}

function output(values) {
  if (!process.env.GITHUB_OUTPUT) {
    throw new Error('GITHUB_OUTPUT is not available.');
  }
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    Object.entries(values).map(([key, value]) => key + '=' + value).join('\n') + '\n',
  );
}

function getModifiedFiles() {
  return git(['diff', '--name-only', '--diff-filter=ACMR', '-z'])
    .stdout.split('\0').filter(Boolean);
}

if (
  !/^[a-f0-9]{40}$/i.test(baseSha || '') ||
  !/^[a-f0-9]{40}$/i.test(expectedHeadSha || '') ||
  !/^\d+$/.test(prNumber || '') ||
  !prHeadRef ||
  !existsSync(gitExecutable)
) {
  throw new Error('A valid base SHA, PR head SHA, PR number, branch ref and Git executable are required.');
}

const refCheck = git(['check-ref-format', '--branch', prHeadRef], { allowFailure: true });
if (refCheck.status !== 0) {
  throw new Error('The PR head branch ref is invalid.');
}

const currentHead = git(['rev-parse', 'HEAD']).stdout.trim();
if (currentHead !== expectedHeadSha) {
  throw new Error(
    'Checkout mismatch: expected ' + expectedHeadSha + ', found ' + currentHead + '.',
  );
}

const lintResult = run(
  process.execPath,
  ['.github/scripts/run-workspace-lint.cjs', 'fix'],
  { allowFailure: true },
);
const modified = getModifiedFiles();
if (modified.length > 200) {
  throw new Error('Auto-fix produced more than 200 changed files; refusing to upload the payload.');
}
if (modified.length === 0 && lintResult.status !== 0) {
  throw new Error('Workspace lint still fails and Auto-fix produced no changes.');
}

let totalBytes = 0;
const files = modified.map((filePath) => {
  if (
    filePath.startsWith('/') ||
    filePath.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(filePath) ||
    filePath.split('/').some((segment) => segment === '..' || segment === '.' || segment === '') ||
    !formatExtensions.has(path.posix.extname(filePath).toLowerCase())
  ) {
    throw new Error('Auto-fix produced an unsupported file path: ' + filePath);
  }
  const fileDescriptor = openSync(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
  let content;
  try {
    const beforeRead = fstatSync(fileDescriptor, { bigint: true });
    if (!beforeRead.isFile() || beforeRead.size > 1000000n) {
      throw new Error('Auto-fix output must be a regular file no larger than 1 MB: ' + filePath);
    }
    content = readFileSync(fileDescriptor);
    const afterRead = fstatSync(fileDescriptor, { bigint: true });
    if (
      beforeRead.ino !== afterRead.ino ||
      beforeRead.size !== afterRead.size ||
      beforeRead.mtimeNs !== afterRead.mtimeNs ||
      beforeRead.ctimeNs !== afterRead.ctimeNs ||
      BigInt(content.length) !== afterRead.size
    ) {
      throw new Error('Auto-fix output changed while it was being read: ' + filePath);
    }
  } finally {
    closeSync(fileDescriptor);
  }
  if (content.length > 1000000) {
    throw new Error('Auto-fix output file exceeds 1 MB: ' + filePath);
  }
  totalBytes += content.length;
  return { path: filePath, content_base64: content.toString('base64') };
});
if (totalBytes > 10000000) {
  throw new Error('Auto-fix output exceeds the 10 MB artifact limit.');
}

const payload = {
  version: 1,
  changed: files.length > 0,
  base_sha: baseSha,
  expected_head_sha: expectedHeadSha,
  head_ref: prHeadRef,
  pr_number: Number(prNumber),
  files,
};
mkdirSync('autofix-artifact', { recursive: true });
writeFileSync(
  'autofix-artifact/payload.json',
  JSON.stringify(payload, null, 2) + '\n',
  { mode: 0o600 },
);
output({ changed: String(payload.changed), head_sha: expectedHeadSha });

if (lintResult.status !== 0) {
  console.log('Some lint errors remain after auto-fix; Gate Check will validate the generated files.');
} else if (files.length === 0) {
  console.log('No automatic lint fixes were needed.');
} else {
  console.log('Generated an auto-fix artifact for ' + files.length + ' changed file(s).');
}
