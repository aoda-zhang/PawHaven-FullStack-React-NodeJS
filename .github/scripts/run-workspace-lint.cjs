const { existsSync, readFileSync } = require('node:fs');
const { dirname, isAbsolute, join, relative, sep } = require('node:path');
const { spawnSync } = require('node:child_process');

const mode = process.argv[2];
const baseSha = process.env.BASE_SHA;
const pnpmHome = process.env.PNPM_HOME;
const pnpmExecutable = pnpmHome ? join(pnpmHome, 'bin', 'pnpm') : '';
const gitExecutable = '/usr/bin/git';

if (!pnpmHome || !isAbsolute(pnpmHome) || !existsSync(pnpmExecutable)) {
  throw new Error('PNPM_HOME must point to the installed pnpm executable.');
}
if (!existsSync(gitExecutable)) {
  throw new Error('The Git executable was not found at ' + gitExecutable + '.');
}
if (!['check', 'fix'].includes(mode)) throw new Error('Usage: run-workspace-lint.cjs <check|fix>.');
if (!/^[a-f0-9]{40}$/i.test(baseSha || '')) throw new Error('BASE_SHA must be a full commit SHA.');

let failed = false;
function run(args) {
  const result = spawnSync(pnpmExecutable, args, { cwd: process.cwd(), encoding: 'utf8', stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    failed = true;
    if (mode === 'check') process.exit(result.status || 1);
  }
}
const diff = spawnSync(gitExecutable, ['diff', '--name-only', '--diff-filter=ACMR', '-z', baseSha + '...HEAD'], { encoding: 'utf8' });
if (diff.status !== 0) throw new Error('Unable to read changed files.');
const changed = diff.stdout.split('\0').filter(Boolean);
const sourceFiles = changed.filter((file) => /\.(?:[cm]?js|jsx|tsx?)$/i.test(file));
const projects = new Map();

for (const file of sourceFiles) {
  let directory = dirname(join(process.cwd(), file));
  while (directory !== process.cwd() && directory.startsWith(process.cwd() + sep)) {
    try {
      const pkg = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
      if (pkg.name && pkg.scripts?.lint) {
        projects.set(pkg.name, { name: pkg.name, directory, scripts: pkg.scripts });
        break;
      }
    } catch {}
    directory = dirname(directory);
  }
}

if (changed.some((file) => file === '.eslintrc.cjs' || file === '.eslintignore' || file.startsWith('libs/eslint-config/'))) {
  throw new Error('Global ESLint configuration changed; refusing to guess the affected workspace scope.');
}
if (projects.size === 0) {
  console.log('No changed source files belong to a workspace with a lint script.');
  if (process.env.DEPS_CHANGED === 'true' && mode === 'check') run(['lint']);
  process.exit(0);
}
for (const project of [...projects.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const script = mode === 'fix' ? 'lint:fix' : 'lint';
  if (!project.scripts[script]) {
    throw new Error(project.name + ' must define "' + script + '" to keep Auto-fix and Gate Check aligned.');
  }
  console.log((mode === 'fix' ? 'Auto-fixing ' : 'Linting ') + project.name + ' at ' + relative(process.cwd(), project.directory) + '.');
  run(['--filter', project.name, 'run', script]);
}
if (failed) process.exitCode = 1;
