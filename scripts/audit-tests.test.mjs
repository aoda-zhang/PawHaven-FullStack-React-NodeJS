import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildAudit, renderMarkdown } from './audit-tests.mjs';

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'pawhaven-audit-'));
  const scope = join(root, 'apps/frontend/portal');
  mkdirSync(join(scope, 'src/features/__tests__'), { recursive: true });
  writeFileSync(join(scope, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run' } }));
  writeFileSync(join(scope, 'src/features/example.ts'), 'export const example = (value) => value + 1;');
  writeFileSync(join(scope, 'src/features/orphan.ts'), 'export const orphan = true;');
  writeFileSync(join(scope, 'src/features/__tests__/example.test.ts'), [
    "import { example } from '../example';",
    "import { it, expect, vi } from 'vitest';",
    "it.skip('skipped', () => expect(example(1)).toBeTruthy());",
    "vi.mock('./external');",
  ].join('\n'));
  return { root };
}

test('maps direct production imports and emits triage signals', () => {
  const f = fixture();
  try {
    const audit = buildAudit({ repoRoot: f.root, scope: 'apps/frontend/portal' });
    const example = audit.sourceRecords.find((item) => item.path.endsWith('/example.ts'));
    assert.ok(example);
    assert.equal(example.directImportTests.length, 1);
    assert.ok(audit.unpairedSources.some((path) => path.endsWith('/orphan.ts')));
    assert.ok(audit.signals.some((item) => item.id === 'skip-only-todo'));
    assert.ok(audit.signals.some((item) => item.id === 'weak-matcher'));
    assert.ok(audit.signals.some((item) => item.id === 'module-mock'));
    assert.equal(audit.packageScripts[0].name, 'test');
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('report explicitly requires human decisions', () => {
  const f = fixture();
  try {
    const markdown = renderMarkdown(buildAudit({ repoRoot: f.root, scope: 'apps/frontend/portal' }));
    assert.match(markdown, /MANUAL REVIEW REQUIRED/);
    assert.match(markdown, /NEEDS DESIGN REVIEW/);
    assert.match(markdown, /never assigns the decision/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('rejects scope traversal outside the repository root', () => {
  const f = fixture();
  try {
    assert.throws(() => buildAudit({ repoRoot: f.root, scope: '../outside' }), /inside the repository root/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
