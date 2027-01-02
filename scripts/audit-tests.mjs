#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_SCOPE = 'apps/frontend/portal';
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs']);
const IGNORED = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.turbo']);

function collect(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return IGNORED.has(entry.name) ? [] : collect(path);
    return entry.isFile() && EXTENSIONS.has(extname(entry.name)) ? [resolve(path)] : [];
  });
}

function collectWorkflowFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return IGNORED.has(entry.name) ? [] : collectWorkflowFiles(path);
    return entry.isFile() && /\.ya?ml$/i.test(entry.name) ? [resolve(path)] : [];
  });
}

function isTest(path, scope) {
  const rel = relative(scope, path).split(sep).join('/');
  return /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel) || /(^|\/)(__tests__|tests)\//.test(rel);
}

function importsIn(content) {
  const found = new Set();
  const patterns = [
    /\b(?:import|export)\b[\s\S]{0,400}?\bfrom\s*['"]([^'"]+)['"]/g,
    /^\s*import\s*['"]([^'"]+)['"]/gm,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of content.matchAll(pattern)) found.add(match[1]);
  return [...found];
}

function resolveImport(specifier, importer, scope, sources) {
  let base;
  if (specifier.startsWith('@/')) base = resolve(scope, 'src', specifier.slice(2));
  else if (specifier.startsWith('.')) base = resolve(dirname(importer), specifier);
  else return null;
  const candidates = [base, ...[...EXTENSIONS].map((ext) => base + ext), ...[...EXTENSIONS].map((ext) => join(base, 'index' + ext))];
  for (const candidate of candidates) if (sources.has(resolve(candidate))) return sources.get(resolve(candidate));
  return null;
}

export function buildAudit({ repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..'), scope = DEFAULT_SCOPE } = {}) {
  const root = resolve(repoRoot);
  const scopeRoot = resolve(root, scope);
  const scopeRel = relative(root, scopeRoot);
  if (!scopeRel || scopeRel.startsWith('..') || isAbsolute(scopeRel)) throw new Error('Scope must be inside the repository root');
  if (!existsSync(scopeRoot) || !statSync(scopeRoot).isDirectory()) throw new Error('Scope directory does not exist: ' + scope);

  const all = collect(scopeRoot);
  const testPaths = all.filter((path) => isTest(path, scopeRoot));
  const sourcePaths = all.filter((path) => {
    const rel = relative(scopeRoot, path).split(sep).join('/');
    return rel.startsWith('src/') && !isTest(path, scopeRoot) && !/\.d\.[cm]?ts$/.test(rel);
  });
  const sourceMap = new Map(sourcePaths.map((path) => [resolve(path), relative(scopeRoot, path).split(sep).join('/')]));
  const tests = testPaths.map((path) => {
    const content = readFileSync(path, 'utf8');
    const direct = new Set(importsIn(content).map((item) => resolveImport(item, path, scopeRoot, sourceMap)).filter(Boolean));
    const signals = [];
    const rules = [
      ['skip-only-todo', /\b(?:it|test|describe)\.(?:skip|only|todo|skipIf|runIf)\s*\(|\b(?:xit|xtest|xdescribe)\s*\(/g, 'Skipped, focused, conditional or todo marker'],
      ['arbitrary-wait', /\bwaitForTimeout\s*\(/g, 'Fixed Playwright wait; prefer observable conditions'],
      ['weak-matcher', /\.(?:toBeDefined|toBeTruthy)\s*\(/g, 'Weak matcher candidate; inspect the contract'],
      ['module-mock', /\bvi\.mock\s*\(/g, 'Module mock; verify the subject remains real'],
    ];
    for (const [id, regex, note] of rules) {
      const matches = [...content.matchAll(regex)];
      if (matches.length) {
        const lines = matches.map((match) => content.slice(0, match.index).split('\n').length);
        signals.push({ id, count: matches.length, lines, note });
      }
    }
    const assertions = (content.match(/\b(?:expect|assert)\s*\(/g) || []).length;
    if (!assertions && !/\b(?:toMatchSnapshot|toMatchInlineSnapshot|ruleTester\.run)\s*\(/.test(content)) {
      signals.push({ id: 'no-obvious-assertion', count: 1, lines: [], note: 'No obvious assertion API detected; inspect manually' });
    }
    return {
      path: relative(scopeRoot, path).split(sep).join('/'),
      directProductionImports: [...direct].sort(),
      testCaseDeclarations: (content.match(/\b(?:it|test)\s*\(/g) || []).length,
      assertionCalls: assertions,
      moduleMockCalls: (content.match(/\bvi\.mock\s*\(/g) || []).length,
      signals,
    };
  });

  const sources = sourcePaths.map((path) => {
    const rel = relative(scopeRoot, path).split(sep).join('/');
    const direct = tests.filter((item) => item.directProductionImports.includes(rel)).map((item) => item.path);
    const stem = path.slice(0, path.length - extname(path).length).split(sep).pop();
    const names = tests.filter((item) => item.path.split('/').pop().replace(/\.(test|spec)\.[^.]+$/, '').startsWith(stem)).map((item) => item.path);
    return { path: rel, directImportTests: direct, nameOnlyCandidates: names.filter((item) => !direct.includes(item)), associatedTests: [...new Set([...direct, ...names])].sort(), decision: 'MANUAL REVIEW REQUIRED' };
  });

  const pkgPath = join(scopeRoot, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  const packageScripts = Object.entries(pkg.scripts || {}).filter(([name, cmd]) => /test|vitest|playwright/i.test(name + ' ' + cmd)).map(([name, command]) => ({ name, command }));
  const packageScriptSignals = packageScripts.filter((item) => /--passWithNoTests/.test(item.command)).map((item) => ({ name: item.name, note: 'Allows a zero-test run to exit successfully; verify this is intentional' }));
  const workflowFiles = collectWorkflowFiles(join(root, '.github', 'workflows'));
  const workflowReferences = workflowFiles.flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, index) => /\b(vitest|playwright|pnpm\s+test|turbo\s+run\s+test|test:e2e)\b/i.test(line) ? [{ path: relative(root, path).split(sep).join('/'), line: index + 1, text: line.trim() }] : []));
  const configs = all.filter((path) => /(^|\/)(vitest|jest|playwright|cypress)\.config\.[^.]+$/.test(relative(scopeRoot, path).split(sep).join('/'))).map((path) => relative(scopeRoot, path).split(sep).join('/'));
  const setup = all.filter((path) => /(^|\/)(vitest|jest)\.setup\.[^.]+$/.test(relative(scopeRoot, path).split(sep).join('/'))).map((path) => relative(scopeRoot, path).split(sep).join('/'));
  return {
    scope: scopeRel.split(sep).join('/'),
    productionFileCount: sources.length,
    testFileCount: tests.length,
    sourceRecords: sources,
    tests,
    unpairedSources: sources.filter((item) => !item.associatedTests.length).map((item) => item.path),
    testsWithoutDirectImports: tests.filter((item) => !item.directProductionImports.length).map((item) => item.path),
    signals: tests.flatMap((item) => item.signals.map((signal) => ({ path: item.path, ...signal }))),
    packageScripts,
    packageScriptSignals,
    workflowReferences,
    runnerConfigs: configs,
    setupFiles: setup,
  };
}

export function renderMarkdown(audit) {
  const lines = [
    '# Test audit inventory: ' + audit.scope,
    '',
    '- Production source files: ' + audit.productionFileCount,
    '- Test files: ' + audit.testFileCount,
    '- Unpaired production files: ' + audit.unpairedSources.length,
    '- Tests without direct production imports: ' + audit.testsWithoutDirectImports.length,
    '- Static review signals: ' + audit.signals.length,
    '',
    '> Triage only, not a quality verdict. Higher-level tests may cover multiple files; type-only, declarative and re-export files may not need dedicated tests.',
    '',
    '| Production file | Associated tests | Direct import evidence | Decision |',
    '| --- | --- | --- | --- |',
  ];
  for (const item of audit.sourceRecords) lines.push('| ' + item.path + ' | ' + (item.associatedTests.join('<br>') || 'None found') + ' | ' + (item.directImportTests.length ? 'Yes' : 'No') + ' | MANUAL REVIEW REQUIRED |');
  lines.push('', '## Tests without direct production imports', '');
  lines.push(...(audit.testsWithoutDirectImports.length ? audit.testsWithoutDirectImports.map((path) => '- ' + path) : ['- None']));
  lines.push('', '## Static review signals', '');
  lines.push(...(audit.signals.length ? audit.signals.map((item) => '- ' + item.path + (item.lines.length ? ':' + item.lines.join(',') : '') + ' — ' + item.id + ' (' + item.count + '): ' + item.note) : ['- None']));
  lines.push('', '## Package test scripts', '');
  lines.push(...(audit.packageScripts.length ? audit.packageScripts.map((item) => '- ' + item.name + ': ' + item.command) : ['- None']));
  lines.push('', '## Package script risk signals', '');
  lines.push(...(audit.packageScriptSignals.length ? audit.packageScriptSignals.map((item) => '- ' + item.name + ': ' + item.note) : ['- None']));
  lines.push('', '## CI workflow test-command references (candidates)', '');
  lines.push(...(audit.workflowReferences.length ? audit.workflowReferences.map((item) => '- ' + item.path + ':' + item.line + ' — ' + item.text) : ['- None found']));
  lines.push('', '## Runner configurations', '');
  lines.push(...(audit.runnerConfigs.length ? audit.runnerConfigs.map((path) => '- ' + path) : ['- None']));
  lines.push(...(audit.setupFiles.length ? audit.setupFiles.map((path) => '- ' + path) : ['- No setup files']));
  lines.push('', '## Unpaired production files', '');
  lines.push(...(audit.unpairedSources.length ? audit.unpairedSources.map((path) => '- ' + path) : ['- None']));
  lines.push('', 'Every source file still requires a human decision: TEST REQUIRED / EXISTING TEST SUFFICIENT / TEST REQUIRED BUT MISSING / NO TEST NEEDED / NEEDS DESIGN REVIEW. This script never assigns the decision or fails CI based on heuristics.', '');
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  let scope = DEFAULT_SCOPE;
  let format = 'markdown';
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--scope') scope = args[++i];
    else if (args[i] === '--format') format = args[++i];
    else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: node scripts/audit-tests.mjs [--scope <directory>] [--format markdown|json]');
      return;
    } else throw new Error('Unknown argument: ' + args[i]);
  }
  if (!['markdown', 'json'].includes(format)) throw new Error('--format must be markdown or json');
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const audit = buildAudit({ repoRoot: root, scope });
  console.log(format === 'json' ? JSON.stringify(audit, null, 2) : renderMarkdown(audit));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
