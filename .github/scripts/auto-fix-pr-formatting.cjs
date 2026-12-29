const { appendFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');

const baseSha = process.env.BASE_SHA;
const expectedHeadSha = process.env.EXPECTED_HEAD_SHA;
const prHeadRef = process.env.PR_HEAD_REF;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    env: options.env || process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    const detail = options.capture
      ? (result.stderr || result.stdout || '').trim()
      : '';
    throw new Error(
      command + ' exited with status ' + result.status +
      (detail ? ': ' + detail : ''),
    );
  }
  return result;
}

function git(args, options = {}) {
  return run('git', args, { ...options, capture: options.capture !== false });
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

function list(value) {
  return value.split('\0').filter(Boolean);
}

if (
  !/^[a-f0-9]{40}$/i.test(baseSha || '') ||
  !/^[a-f0-9]{40}$/i.test(expectedHeadSha || '') ||
  !prHeadRef ||
  prHeadRef.startsWith('-')
) {
  throw new Error('BASE_SHA, EXPECTED_HEAD_SHA and a valid PR_HEAD_REF are required.');
}

const currentHead = git(['rev-parse', 'HEAD']).stdout.trim();
if (currentHead !== expectedHeadSha) {
  throw new Error(
    'Checkout mismatch: expected ' + expectedHeadSha + ', found ' + currentHead + '.',
  );
}

const remoteRef = 'refs/remotes/origin/' + prHeadRef;
const remoteHeadResult = git(['rev-parse', '--verify', remoteRef], { allowFailure: true });
if (remoteHeadResult.status !== 0) {
  throw new Error('Could not resolve fetched PR branch ref: ' + remoteRef + '.');
}
const remoteHead = remoteHeadResult.stdout.trim();

const lintResult = run(
  'node',
  ['.github/scripts/run-workspace-lint.cjs', 'fix'],
  { allowFailure: true },
);
const modified = list(
  git(['diff', '--name-only', '--diff-filter=ACMR', '-z']).stdout,
);

let generatedHead = expectedHeadSha;
if (modified.length > 0) {
  run('git', ['config', 'user.name', 'github-actions[bot]']);
  run('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  run('git', ['add', '--', ...modified]);
  const staged = git(['diff', '--cached', '--quiet'], { allowFailure: true });
  if (staged.status !== 0) {
    run('git', ['commit', '-m', 'style(ci): auto-fix workspace lint issues'], {
      env: { ...process.env, HUSKY: '0' },
    });
    generatedHead = git(['rev-parse', 'HEAD']).stdout.trim();
  }
}

if (remoteHead !== expectedHeadSha) {
  const remoteParents = git(['rev-list', '--parents', '-n', '1', remoteHead])
    .stdout.trim().split(/\s+/);
  const remoteTree = git(['rev-parse', remoteHead + '^{tree}']).stdout.trim();
  const generatedTree = git(['rev-parse', generatedHead + '^{tree}']).stdout.trim();

  if (
    remoteParents.length === 2 &&
    remoteParents[1] === expectedHeadSha &&
    remoteTree === generatedTree
  ) {
    run('git', ['reset', '--hard', remoteHead]);
    output({ changed: 'true', head_sha: remoteHead });
    console.log(
      'Reusing already-pushed auto-fix commit ' + remoteHead +
      '; its parent and tree match the regenerated fix.',
    );
    if (lintResult.status !== 0) {
      console.log('Some lint errors remain after auto-fix; Gate Check will validate the committed result.');
    }
    process.exit(0);
  }

  throw new Error(
    'Remote PR branch advanced from ' + expectedHeadSha + ' to ' + remoteHead +
    ' with a different ancestry or tree; refusing to overwrite it.',
  );
}

if (modified.length === 0) {
  if (lintResult.status !== 0) {
    throw new Error('Workspace lint still fails and Auto-fix produced no changes.');
  }
  output({ changed: 'false', head_sha: expectedHeadSha });
  console.log('No automatic lint fixes were needed.');
} else {
  output({ changed: 'true', head_sha: generatedHead });
  if (lintResult.status !== 0) {
    console.log('Some lint errors remain after auto-fix; Gate Check will validate the committed result.');
  }
}
