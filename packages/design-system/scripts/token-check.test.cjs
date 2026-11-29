const { spawnSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const SCRIPT = join(__dirname, 'token-check.cjs');

const TOKEN_CSS = ':root {\n  --color-primary: #123456;\n}\n';
const THEME_CSS = ':root {\n  --color-surface: var(--color-primary);\n}\n';
const PORTAL_TOKENS_CSS =
  ':root {\n  --color-status: var(--color-primary);\n}\n';
const PWM_CSS = '.pdf { color: var(--color-primary); }\n';
const CLEAN_SOURCE =
  'export const Sample = () => <div className="text-body" />;\n';
const VIOLATING_SOURCE =
  'export const Sample = () => (\n  <div className="text-[1.875rem] text-[red]" />\n);\n';

const write = (root, relativePath, content) => {
  const absolute = join(root, relativePath);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, content);
};

/** A fixture with exactly the paths token-check requires, plus the probe file. */
const createFixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'token-check-'));
  write(root, 'packages/design-system/src/tokens/tokens.css', TOKEN_CSS);
  write(root, 'packages/design-system/src/theme.css', THEME_CSS);
  write(
    root,
    'apps/frontend/portal/src/shared/utils/rescue-status/rescueStatusColors.css',
    PORTAL_TOKENS_CSS,
  );
  write(root, 'packages/ui/src/index.ts', 'export const ui = 1;\n');
  write(
    root,
    'packages/frontend-core/src/index.ts',
    'export const core = 1;\n',
  );
  write(
    root,
    'apps/backend/document-service/src/modules/pdf/engine/index.css',
    PWM_CSS,
  );
  write(
    root,
    'apps/backend/document-service/src/modules/pdf/engine/sample.ts',
    'export const pdf = 1;\n',
  );
  return root;
};

const run = (root, source, extraEnv = {}) => {
  write(root, 'apps/frontend/portal/src/Sample.tsx', source);
  return spawnSync(process.execPath, [SCRIPT], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, TOKEN_CHECK_ROOT: root, ...extraEnv },
  });
};

test('flags arbitrary rem values and named colours', () => {
  const root = createFixture();
  try {
    const result = run(root, VIOLATING_SOURCE);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /arbitrary-rem/);
    assert.match(result.stderr, /arbitrary-named-color/);
    assert.match(
      result.stderr,
      /fail\s+apps\/frontend\/portal\/src\/Sample\.tsx:\d+\s+arbitrary-rem/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('accepts a semantic utility and reports annotations when annotated', () => {
  const root = createFixture();
  try {
    const clean = run(root, CLEAN_SOURCE);

    assert.equal(clean.status, 0);
    assert.match(clean.stdout, /token-check: OK/);
    assert.doesNotMatch(clean.stderr, /arbitrary-rem|arbitrary-named-color/);

    const annotated = run(root, VIOLATING_SOURCE, { GITHUB_ACTIONS: 'true' });

    assert.equal(annotated.status, 1);
    assert.match(
      annotated.stdout,
      /::error file=apps\/frontend\/portal\/src\/Sample\.tsx,line=\d+,title=Design token arbitrary-rem::/,
    );
    assert.match(
      annotated.stdout,
      /::error file=apps\/frontend\/portal\/src\/Sample\.tsx,line=\d+,title=Design token arbitrary-named-color::/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
