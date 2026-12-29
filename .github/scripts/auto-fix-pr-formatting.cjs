const { appendFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');

const baseSha = process.env.BASE_SHA;
const expectedHeadSha = process.env.EXPECTED_HEAD_SHA;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    cwd: options.cwd,
    env: options.env || process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(command + ' exited with status ' + result.status);
  }
  return result;
}

function git(args, options = {}) {
  return run('git', args, { ...options, capture: options.capture ?? true });
}

function output(values) {
  const target = process.env.GITHUB_OUTPUT;
  if (!target) throw new Error('GITHUB_OUTPUT is not available.');
  appendFileSync(
    target,
    Object.entries(values)
      .map(([key, value]) => key + '=' + value)
      .join('\n') + '\n',
  );
}

function list(value) {
  return value.split('\0').filter(Boolean);
}

if (
  !/^[a-f0-9]{40}$/i.test(baseSha || '') ||
  !/^[a-f0-9]{40}$/i.test(expectedHeadSha || '')
) {
  throw new Error('BASE_SHA and EXPECTED_HEAD_SHA must be full commit SHAs.');
}

const currentHead = git(['rev-parse', 'HEAD']).stdout.trim();
if (currentHead !== expectedHeadSha) {
  throw new Error(
    'Checkout mismatch: expected ' +
      expectedHeadSha +
      ', found ' +
      currentHead +
      '.',
  );
}

const diff = git([
  'diff',
  '--name-only',
  '--diff-filter=ACMR',
  '-z',
  baseSha + '...HEAD',
]);
const changedFiles = list(diff.stdout);
const sourceFiles = changedFiles.filter((file) =>
  /\.(?:[cm]?js|jsx|tsx?)$/i.test(file),
);
const prettierFiles = sourceFiles.filter((file) => !/\.min\.js$/i.test(file));

if (sourceFiles.length > 0) {
  console.log(
    'Running ESLint auto-fix on ' +
      sourceFiles.length +
      ' changed source file(s).',
  );
}
// Use the portal package root so its lint command does not inherit the repository-level ignore rules.
const portalRoot = 'apps/frontend/portal';
const portalSourceFiles = sourceFiles
  .filter((file) => file.startsWith(portalRoot + '/src/'))
  .map((file) => file.slice(portalRoot.length + 1));
const otherSourceFiles = sourceFiles.filter(
  (file) => !file.startsWith(portalRoot + '/src/'),
);
const fullWorkspaceLint = changedFiles.some(
  (file) =>
    file === 'package.json' ||
    file === 'pnpm-lock.yaml' ||
    file === '.eslintrc.cjs' ||
    file === '.eslintignore' ||
    file.startsWith('libs/eslint-config/'),
);

let eslintFailed = false;
if (fullWorkspaceLint) {
  console.log(
    'Dependency/config changes require the portal workspace lint scope.',
  );
  const result = run(
    'pnpm',
    [
      'exec',
      'eslint',
      '--fix',
      '--cache',
      '--cache-location',
      '.eslintcache',
      '--ext',
      '.ts,.tsx',
      'src',
    ],
    { allowFailure: true, cwd: portalRoot },
  );
  eslintFailed ||= result.status !== 0;
  run('pnpm', ['exec', 'prettier', '--write', 'src'], { cwd: portalRoot });
} else if (portalSourceFiles.length > 0) {
  console.log(
    'Running portal ESLint auto-fix on ' +
      portalSourceFiles.length +
      ' changed source file(s).',
  );
  const result = run(
    'pnpm',
    [
      'exec',
      'eslint',
      '--fix',
      '--cache',
      '--cache-location',
      '.eslintcache',
      '--ext',
      '.ts,.tsx',
      ...portalSourceFiles,
    ],
    { allowFailure: true, cwd: portalRoot },
  );
  eslintFailed ||= result.status !== 0;
  run('pnpm', ['exec', 'prettier', '--write', ...portalSourceFiles], {
    cwd: portalRoot,
  });
}

if (otherSourceFiles.length > 0) {
  console.log(
    'Running ESLint auto-fix on ' +
      otherSourceFiles.length +
      ' other changed source file(s).',
  );
  const result = run(
    'pnpm',
    [
      'exec',
      'eslint',
      '--fix',
      '--cache',
      '--cache-location',
      '.eslintcache',
      '--ignore-path',
      '.eslintignore',
      ...otherSourceFiles,
    ],
    { allowFailure: true },
  );
  eslintFailed ||= result.status !== 0;
  const otherPrettierFiles = otherSourceFiles.filter(
    (file) => !/\\.min\\.js$/i.test(file),
  );
  if (otherPrettierFiles.length > 0) {
    run('pnpm', ['exec', 'prettier', '--write', ...otherPrettierFiles]);
  }
}

const eslintResult = { status: eslintFailed ? 1 : 0 };

const modified = list(
  git(['diff', '--name-only', '--diff-filter=ACMR', '-z']).stdout,
);
if (modified.length === 0) {
  if (eslintResult.status !== 0) {
    throw new Error(
      'ESLint reported non-fixable errors and no automatic changes were produced.',
    );
  }
  console.log('No automatic formatting or lint fixes were needed.');
  output({ changed: 'false', head_sha: expectedHeadSha });
} else {
  run('git', ['config', 'user.name', 'github-actions[bot]']);
  run('git', [
    'config',
    'user.email',
    '41898282+github-actions[bot]@users.noreply.github.com',
  ]);
  run('git', ['add', '--', ...modified]);
  const staged = git(['diff', '--cached', '--quiet'], { allowFailure: true });
  if (staged.status === 0) {
    if (eslintResult.status !== 0) {
      throw new Error(
        'ESLint reported non-fixable errors and no staged automatic changes remain.',
      );
    }
    console.log('No staged automatic changes remain.');
    output({ changed: 'false', head_sha: expectedHeadSha });
  } else {
    run(
      'git',
      ['commit', '-m', 'style(ci): auto-fix ESLint and Prettier issues'],
      {
        env: { ...process.env, HUSKY: '0' },
      },
    );
    const fixedHead = git(['rev-parse', 'HEAD']).stdout.trim();
    console.log('Created formatting-fix commit ' + fixedHead + '.');
    if (eslintResult.status !== 0) {
      console.log(
        'ESLint still reports non-fixable issues; the fresh Gate Check will report them.',
      );
    }
    output({ changed: 'true', head_sha: fixedHead });
  }
}
