const { appendFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');

const baseSha = process.env.BASE_SHA;
const expectedHeadSha = process.env.EXPECTED_HEAD_SHA;
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', env: options.env || process.env });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) throw new Error(command + ' exited with status ' + result.status);
  return result;
}
function git(args, options = {}) { return run('git', args, { ...options, capture: options.capture ?? true }); }
function output(values) {
  if (!process.env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is not available.');
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(values).map(([key, value]) => key + '=' + value).join('\n') + '\n');
}
function list(value) { return value.split('\0').filter(Boolean); }

if (!/^[a-f0-9]{40}$/i.test(baseSha || '') || !/^[a-f0-9]{40}$/i.test(expectedHeadSha || '')) throw new Error('BASE_SHA and EXPECTED_HEAD_SHA must be full commit SHAs.');
const currentHead = git(['rev-parse', 'HEAD']).stdout.trim();
if (currentHead !== expectedHeadSha) throw new Error('Checkout mismatch: expected ' + expectedHeadSha + ', found ' + currentHead + '.');
const lintResult = run('node', ['.github/scripts/run-workspace-lint.cjs', 'fix'], { allowFailure: true });
const modified = list(git(['diff', '--name-only', '--diff-filter=ACMR', '-z']).stdout);
if (modified.length === 0) {
  if (lintResult.status !== 0) throw new Error('Workspace lint still fails and Auto-fix produced no changes.');
  output({ changed: 'false', head_sha: expectedHeadSha });
  console.log('No automatic lint fixes were needed.');
} else {
  run('git', ['config', 'user.name', 'github-actions[bot]']);
  run('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  run('git', ['add', '--', ...modified]);
  const staged = git(['diff', '--cached', '--quiet'], { allowFailure: true });
  if (staged.status === 0) output({ changed: 'false', head_sha: expectedHeadSha });
  else {
    run('git', ['commit', '-m', 'style(ci): auto-fix workspace lint issues'], { env: { ...process.env, HUSKY: '0' } });
    output({ changed: 'true', head_sha: git(['rev-parse', 'HEAD']).stdout.trim() });
    if (lintResult.status !== 0) console.log('Some lint errors remain after auto-fix; Gate Check will validate the committed result.');
  }
}
