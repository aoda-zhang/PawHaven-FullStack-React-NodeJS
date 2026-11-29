const { spawnSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { scanCss, scanSource } = require('./token-check.cjs');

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

const SOURCE_FILE = 'apps/frontend/portal/src/Sample.tsx';
const CSS_FILE = 'packages/ui/src/sample.css';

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

const run = (root, source, extraEnv = {}, css = null) => {
  write(root, 'apps/frontend/portal/src/Sample.tsx', source);
  if (css !== null) write(root, 'packages/ui/src/sample.css', css);
  // A caller's allowlist override must not leak into fixtures that do not set
  // one; explicit `extraEnv` still wins so the allowlist tests stay targeted.
  const { TOKEN_CHECK_ALLOWLIST: _callerAllowlist, ...environment } =
    process.env;
  return spawnSync(process.execPath, [SCRIPT], {
    cwd: root,
    encoding: 'utf8',
    env: { ...environment, TOKEN_CHECK_ROOT: root, ...extraEnv },
  });
};

// ── Rule matrix ──────────────────────────────────────────────
//
// One row per rule family. `rule` is the id that must fire; a row without
// `rule` must produce no findings at all.

const RULE_ROWS = [
  // Colour — raw values
  {
    theme: 'colour',
    label: 'raw hex literal',
    scope: 'source',
    rule: 'raw-hex',
    text: "const tone = '#ff0000';",
  },
  {
    theme: 'colour',
    label: 'raw palette shade',
    scope: 'source',
    rule: 'palette-name',
    text: '<div className="text-red-500" />',
  },
  {
    theme: 'colour',
    label: 'palette without shade',
    scope: 'source',
    rule: 'palette-name',
    text: '<div className="bg-white" />',
  },
  {
    theme: 'colour',
    label: 'palette border axis',
    scope: 'source',
    rule: 'palette-name',
    text: '<div className="border-x-red-500" />',
  },
  {
    theme: 'colour',
    label: 'palette divide axis',
    scope: 'source',
    rule: 'palette-name',
    text: '<div className="divide-y-gray-200" />',
  },
  {
    theme: 'colour',
    label: 'palette ring offset',
    scope: 'source',
    rule: 'palette-name',
    text: '<div className="ring-offset-blue-500" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary hex',
    scope: 'source',
    rule: 'arbitrary-hex-color',
    text: '<div className="text-[#f00]" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary named',
    scope: 'source',
    rule: 'arbitrary-named-color',
    text: '<div className="text-[red]" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary transparent',
    scope: 'source',
    rule: 'arbitrary-named-color',
    text: '<div className="bg-[transparent]" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary typed named',
    scope: 'source',
    rule: 'arbitrary-named-color',
    text: '<div className="text-[color:red]" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary rgb',
    scope: 'source',
    rule: 'arbitrary-color-function',
    text: '<div className="text-[rgb(0_0_0)]" />',
  },
  {
    theme: 'colour',
    label: 'arbitrary oklch',
    scope: 'source',
    rule: 'arbitrary-color-function',
    text: '<div className="bg-[oklch(0.5_0.1_20)]" />',
  },
  {
    theme: 'colour',
    label: 'var bypass on bg',
    scope: 'source',
    rule: 'var-bypass',
    text: '<div className="bg-[var(--color-primary)]" />',
  },
  {
    theme: 'colour',
    label: 'var bypass on border',
    scope: 'source',
    rule: 'var-bypass',
    text: '<div className="border-[var(--color-border)]" />',
  },
  {
    theme: 'colour',
    label: 'var bypass on fill',
    scope: 'source',
    rule: 'var-bypass',
    text: '<div className="fill-[var(--color-text)]" />',
  },
  {
    theme: 'colour',
    label: 'var bypass on divide',
    scope: 'source',
    rule: 'var-bypass',
    text: '<div className="divide-[var(--color-divider)]" />',
  },
  {
    theme: 'colour',
    label: 'CSS named declaration',
    scope: 'css',
    rule: 'raw-color-declaration',
    text: '.a { color: red; }',
  },
  {
    theme: 'colour',
    label: 'CSS colour function declaration',
    scope: 'css',
    rule: 'raw-color-function',
    text: '.a { border-color: rgb(0 0 0); }',
  },
  {
    theme: 'colour',
    label: 'CSS hex declaration',
    scope: 'css',
    rule: 'raw-hex',
    text: '.a { background: #fff; }',
  },
  {
    theme: 'colour',
    label: 'inline style colour',
    scope: 'source',
    rule: 'inline-style-color',
    text: "<div style={{ color: 'red' }} />",
  },
  {
    theme: 'colour',
    label: 'inline style background',
    scope: 'source',
    rule: 'inline-style-color',
    text: "<div style={{ backgroundColor: '#fff' }} />",
  },
  {
    theme: 'colour',
    label: 'SVG fill attribute',
    scope: 'source',
    rule: 'inline-attribute-color',
    text: '<svg><path fill="red" /></svg>',
  },
  {
    theme: 'colour',
    label: 'SVG stroke attribute',
    scope: 'source',
    rule: 'inline-attribute-color',
    text: '<svg><path stroke="#fff" /></svg>',
  },
  {
    theme: 'colour',
    label: 'SVG stopColor attribute',
    scope: 'source',
    rule: 'inline-attribute-color',
    text: '<svg><stop stopColor="#000" /></svg>',
  },

  // Typography
  {
    theme: 'typography',
    label: 'arbitrary font size rem',
    scope: 'source',
    rule: 'arbitrary-font-size',
    text: '<div className="text-[1.875rem]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary font size px',
    scope: 'source',
    rule: 'arbitrary-font-size',
    text: '<div className="text-[12px]" />',
  },
  {
    theme: 'typography',
    label: 'typed arbitrary font size',
    scope: 'source',
    rule: 'arbitrary-font-size',
    text: '<div className="text-[length:12px]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary font weight number',
    scope: 'source',
    rule: 'arbitrary-font-weight',
    text: '<div className="font-[600]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary font weight keyword',
    scope: 'source',
    rule: 'arbitrary-font-weight',
    text: '<div className="font-[bold]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary line height',
    scope: 'source',
    rule: 'arbitrary-line-height',
    text: '<div className="leading-[1.5]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary line height px',
    scope: 'source',
    rule: 'arbitrary-line-height',
    text: '<div className="leading-[24px]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary letter spacing',
    scope: 'source',
    rule: 'arbitrary-letter-spacing',
    text: '<div className="tracking-[0.02em]" />',
  },
  {
    theme: 'typography',
    label: 'arbitrary font family',
    scope: 'source',
    rule: 'arbitrary-font-family',
    text: '<div className="font-[Inter]" />',
  },
  {
    theme: 'typography',
    label: 'CSS font size declaration',
    scope: 'css',
    rule: 'raw-typography-declaration',
    text: '.a { font-size: 12px; }',
  },
  {
    theme: 'typography',
    label: 'CSS font family declaration',
    scope: 'css',
    rule: 'raw-typography-declaration',
    text: '.a { font-family: Inter, sans-serif; }',
  },
  {
    theme: 'typography',
    label: 'CSS line height declaration',
    scope: 'css',
    rule: 'raw-typography-declaration',
    text: '.a { line-height: 1.6; }',
  },
  {
    theme: 'typography',
    label: 'CSS font weight declaration',
    scope: 'css',
    rule: 'raw-typography-declaration',
    text: '.a { font-weight: 600; }',
  },
  {
    theme: 'typography',
    label: 'CSS letter spacing declaration',
    scope: 'css',
    rule: 'raw-typography-declaration',
    text: '.a { letter-spacing: 0.02em; }',
  },
  {
    theme: 'typography',
    label: 'inline style font size',
    scope: 'source',
    rule: 'inline-style-typography',
    text: "<div style={{ fontSize: '12px' }} />",
  },
  {
    theme: 'typography',
    label: 'inline style font weight',
    scope: 'source',
    rule: 'inline-style-typography',
    text: '<div style={{ fontWeight: 600 }} />',
  },
  {
    theme: 'typography',
    label: 'inline style line height',
    scope: 'source',
    rule: 'inline-style-typography',
    text: "<div style={{ lineHeight: '1.6' }} />",
  },
  {
    theme: 'typography',
    label: 'inline style letter spacing',
    scope: 'source',
    rule: 'inline-style-typography',
    text: "<div style={{ letterSpacing: '0.02em' }} />",
  },
  {
    theme: 'typography',
    label: 'inline style font family',
    scope: 'source',
    rule: 'inline-style-typography',
    text: "<div style={{ fontFamily: 'Inter' }} />",
  },

  // Radius / shadow
  {
    theme: 'radius/shadow',
    label: 'inline style border radius',
    scope: 'source',
    rule: 'inline-style-radius',
    text: "<div style={{ borderRadius: '8px' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'inline style box shadow',
    scope: 'source',
    rule: 'inline-style-shadow',
    text: "<div style={{ boxShadow: '0 1px 2px black' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'raw radius utility',
    scope: 'source',
    rule: 'raw-radius',
    text: '<div className="rounded-lg" />',
  },
  {
    theme: 'radius/shadow',
    label: 'arbitrary radius',
    scope: 'source',
    rule: 'arbitrary-radius',
    text: '<div className="rounded-[10px]" />',
  },
  {
    theme: 'radius/shadow',
    label: 'arbitrary shadow',
    scope: 'source',
    rule: 'arbitrary-shadow',
    text: '<div className="shadow-[0_1px_2px_rgb(0_0_0)]" />',
  },
  {
    theme: 'radius/shadow',
    label: 'CSS border radius',
    scope: 'css',
    rule: 'raw-radius-declaration',
    text: '.a { border-radius: 8px; }',
  },
  {
    theme: 'radius/shadow',
    label: 'CSS box shadow',
    scope: 'css',
    rule: 'raw-shadow-declaration',
    text: '.a { box-shadow: 0 1px 2px #000; }',
  },

  // Spacing / sizing / lengths
  {
    theme: 'sizing',
    label: 'arbitrary px',
    scope: 'source',
    rule: 'px-arbitrary',
    text: '<div className="w-[12px]" />',
  },
  {
    theme: 'sizing',
    label: 'arbitrary rem',
    scope: 'source',
    rule: 'arbitrary-rem',
    text: '<div className="max-w-[28rem]" />',
  },
  {
    theme: 'sizing',
    label: 'arbitrary em',
    scope: 'source',
    rule: 'arbitrary-rem',
    text: '<div className="max-w-[2em]" />',
  },
  {
    theme: 'sizing',
    label: 'arbitrary calc',
    scope: 'source',
    rule: 'arbitrary-calc-length',
    text: '<div className="w-[calc(100%-1rem)]" />',
  },
  {
    theme: 'sizing',
    label: 'CSS padding',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { padding: 8px; }',
  },
  {
    theme: 'sizing',
    label: 'CSS margin',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { margin: 1rem; }',
  },
  {
    theme: 'sizing',
    label: 'CSS gap',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { gap: 2em; }',
  },
  {
    theme: 'sizing',
    label: 'CSS width',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { width: 12rem; }',
  },
  {
    theme: 'sizing',
    label: 'CSS height',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { height: 8px; }',
  },
  {
    theme: 'sizing',
    label: 'CSS inset',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { top: 1em; }',
  },

  // Token bypass / definitions
  {
    theme: 'bypass',
    label: 'raw token definition hex',
    scope: 'css',
    rule: 'raw-token-definition',
    text: '.a { --brand: #fff; }',
  },
  {
    theme: 'bypass',
    label: 'raw token definition named',
    scope: 'css',
    rule: 'raw-token-definition',
    text: '.a { --accent: red; }',
  },
  {
    theme: 'bypass',
    label: 'theme() function',
    scope: 'css',
    rule: 'theme-function',
    text: ".a { color: theme('colors.primary'); }",
  },
  {
    theme: 'bypass',
    label: 'theme() in source',
    scope: 'source',
    rule: 'theme-function',
    text: "const c = theme('colors.primary');",
  },
  {
    theme: 'bypass',
    label: '@apply palette class',
    scope: 'css',
    rule: 'apply-palette',
    text: '.a { @apply bg-red-500; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary font size',
    scope: 'css',
    rule: 'arbitrary-font-size',
    text: '.a { @apply text-[1.875rem]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary named colour',
    scope: 'css',
    rule: 'arbitrary-named-color',
    text: '.a { @apply text-[red]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary radius',
    scope: 'css',
    rule: 'arbitrary-radius',
    text: '.a { @apply rounded-[10px]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary shadow',
    scope: 'css',
    rule: 'arbitrary-shadow',
    text: '.a { @apply shadow-[0_1px_2px_rgb(0_0_0)]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary line height',
    scope: 'css',
    rule: 'arbitrary-line-height',
    text: '.a { @apply leading-[1.5]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary letter spacing',
    scope: 'css',
    rule: 'arbitrary-letter-spacing',
    text: '.a { @apply tracking-[0.02em]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary font family',
    scope: 'css',
    rule: 'arbitrary-font-family',
    text: '.a { @apply font-[Inter]; }',
  },
  {
    theme: 'bypass',
    label: '@apply arbitrary calc',
    scope: 'css',
    rule: 'arbitrary-calc-length',
    text: '.a { @apply w-[calc(100%-1rem)]; }',
  },
  {
    theme: 'bypass',
    label: '@apply var bypass',
    scope: 'css',
    rule: 'var-bypass',
    text: '.a { @apply bg-[var(--color-primary)]; }',
  },
  {
    theme: 'sizing',
    label: 'negative CSS spacing',
    scope: 'css',
    rule: 'raw-spacing-declaration',
    text: '.a { margin-top: -8px; }',
  },
  {
    theme: 'colour',
    label: 'whitespace around a style attribute',
    scope: 'source',
    rule: 'inline-style-color',
    text: "<div style = {{ color: 'red' }} />",
  },
  {
    theme: 'colour',
    label: 'literal fallback in a custom property',
    scope: 'css',
    rule: 'raw-token-definition',
    text: '.a { --accent: var(--color-missing, red); }',
  },
  {
    theme: 'colour',
    label: 'literal fallback after a named token',
    scope: 'css',
    rule: 'raw-color-declaration',
    text: '.a { color: var(--color-white, red); }',
  },
  {
    theme: 'radius/shadow',
    label: 'inline shadow with a raw length beside a colour token',
    scope: 'source',
    rule: 'inline-style-shadow',
    text: "<div style={{ boxShadow: '0 1px 2px var(--color-primary)' }} />",
  },
].filter((row) => row.text !== null);

const ALLOWED_ROWS = [
  {
    theme: 'colour',
    label: 'semantic colour utilities',
    scope: 'source',
    text: '<div className="text-primary bg-surface border-border" />',
  },
  {
    theme: 'colour',
    label: 'token var consumption',
    scope: 'css',
    text: '.a { color: var(--color-text); background: var(--color-surface); }',
  },
  {
    theme: 'colour',
    label: 'token definition from a token',
    scope: 'css',
    text: '.a { --brand: var(--color-primary); }',
  },
  {
    theme: 'colour',
    label: 'token definition composed from tokens',
    scope: 'css',
    text: '.a { --nav: color-mix(in srgb, var(--color-primary) 88%, transparent); }',
  },
  {
    theme: 'colour',
    label: 'CSS colour keywords',
    scope: 'css',
    text: '.a { color: inherit; background: transparent; }',
  },
  {
    theme: 'colour',
    label: 'currentColor keyword',
    scope: 'css',
    text: '.a { color: currentColor; }',
  },
  {
    theme: 'colour',
    label: 'reset keywords',
    scope: 'css',
    text: '.a { color: initial; border-color: unset; outline-color: revert; }',
  },
  {
    theme: 'colour',
    label: 'SVG none and currentColor',
    scope: 'source',
    text: '<svg><path fill="none" stroke="currentColor" /></svg>',
  },
  {
    theme: 'colour',
    label: 'data field named color',
    scope: 'source',
    text: "const payload = { appearance: { color: 'black' } };",
  },
  {
    theme: 'colour',
    label: 'url arbitrary value',
    scope: 'source',
    text: '<div className="bg-[url(/hero.png)]" />',
  },
  {
    theme: 'colour',
    label: 'non-token arbitrary size',
    scope: 'source',
    text: '<div className="text-[var(--font-size-sm)]" />',
  },
  {
    theme: 'typography',
    label: 'semantic typography utilities',
    scope: 'source',
    text: '<div className="text-body font-semibold leading-snug tracking-tight" />',
  },
  {
    theme: 'typography',
    label: 'CSS typography from tokens',
    scope: 'css',
    text: '.a { font-size: var(--font-size-sm); font-family: var(--font-sans); line-height: var(--leading-tight); }',
  },
  {
    theme: 'typography',
    label: 'CSS typography keywords',
    scope: 'css',
    text: '.a { line-height: normal; letter-spacing: normal; }',
  },
  {
    theme: 'typography',
    label: 'inline style without colour',
    scope: 'source',
    text: "<div style={{ display: 'flex', width: '100%' }} />",
  },
  {
    theme: 'typography',
    label: 'inline typography from tokens',
    scope: 'source',
    text: "<div style={{ fontSize: 'var(--text-sm)', lineHeight: 'var(--leading-tight)' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'inline radius zero and percentage',
    scope: 'source',
    text: "<div style={{ borderRadius: '50%', borderWidth: 0 }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'inline shadow from tokens',
    scope: 'source',
    text: "<div style={{ boxShadow: 'var(--shadow-modal)' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'inline shadow composed from tokens',
    scope: 'source',
    text: "<div style={{ boxShadow: '0 0 0 var(--border-width-2) var(--color-primary)' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'inline shadow none',
    scope: 'source',
    text: "<div style={{ boxShadow: 'none' }} />",
  },
  {
    theme: 'radius/shadow',
    label: 'approved radius and shadow tokens',
    scope: 'source',
    text: '<div className="rounded-card shadow-modal" />',
  },
  {
    theme: 'radius/shadow',
    label: 'CSS shadow from tokens',
    scope: 'css',
    text: '.a { box-shadow: 0 0 0 var(--border-width-2) var(--color-primary); }',
  },
  {
    theme: 'radius/shadow',
    label: 'percentage radius',
    scope: 'css',
    text: '.a { border-radius: 50%; }',
  },
  {
    theme: 'sizing',
    label: 'layout primitives',
    scope: 'css',
    text: '.a { width: 100%; margin: 0 auto; padding: 0; height: auto; }',
  },
  {
    theme: 'sizing',
    label: 'viewport layout primitive',
    scope: 'css',
    text: '.a { width: 100vw; }',
  },
  {
    theme: 'sizing',
    label: 'spacing from tokens',
    scope: 'css',
    text: '.a { padding: var(--spacing-2); gap: var(--spacing-4); }',
  },
  {
    theme: 'sizing',
    label: 'semantic width utilities',
    scope: 'source',
    text: '<div className="w-full h-auto" />',
  },
  {
    theme: 'bypass',
    label: 'semantic @apply',
    scope: 'css',
    text: '.a { @apply bg-primary text-body; }',
  },
  {
    theme: 'bypass',
    label: 'token definition in a primitive file',
    scope: 'tokens',
    text: ':root { --color-red-1: #fff; }',
  },
  {
    theme: 'bypass',
    label: 'primitive colour function',
    scope: 'tokens',
    text: ':root { --color-shadow: rgba(0, 0, 0, 0.1); }',
  },
  {
    theme: 'colour',
    label: 'semantic utility whose name extends a palette name',
    scope: 'source',
    text: '<div className="bg-red-alert" />',
  },
  {
    theme: 'colour',
    label: 'token whose name contains a colour word',
    scope: 'css',
    text: '.a { color: var(--color-white); }',
  },
];

const scan = (scope, text) => {
  if (scope === 'source') return scanSource(SOURCE_FILE, text);
  if (scope === 'tokens')
    return scanCss('packages/design-system/src/tokens/color.css', text);
  return scanCss(CSS_FILE, text);
};

for (const row of RULE_ROWS) {
  test(`${row.theme}: ${row.label} fires ${row.rule}`, () => {
    const ids = scan(row.scope, row.text).map((finding) => finding.ruleId);
    assert.ok(
      ids.includes(row.rule),
      `${row.rule} did not fire; got [${ids.join(', ')}]`,
    );
  });
}

for (const row of ALLOWED_ROWS) {
  test(`${row.theme}: ${row.label} is clean`, () => {
    const findings = scan(row.scope, row.text);
    assert.deepEqual(
      findings,
      [],
      `unexpected findings: ${findings
        .map((finding) => `${finding.ruleId} (${finding.message})`)
        .join('; ')}`,
    );
  });
}

test('font weight and family arbitrary values do not cross-match', () => {
  const weight = scanSource(SOURCE_FILE, '<div className="font-[600]" />');
  assert.ok(
    weight.some((finding) => finding.ruleId === 'arbitrary-font-weight'),
  );
  assert.ok(
    !weight.some((finding) => finding.ruleId === 'arbitrary-font-family'),
  );

  const family = scanSource(SOURCE_FILE, '<div className="font-[Inter]" />');
  assert.ok(
    family.some((finding) => finding.ruleId === 'arbitrary-font-family'),
  );
  assert.ok(
    !family.some((finding) => finding.ruleId === 'arbitrary-font-weight'),
  );
});

// ── Existing fixture and annotation coverage ─────────────────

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

test('flags raw CSS declarations and token definitions', () => {
  const root = createFixture();
  try {
    const result = run(
      root,
      CLEAN_SOURCE,
      {},
      '.card { color: red; padding: 8px; }\n',
    );

    assert.equal(result.status, 1);
    assert.match(result.stderr, /raw-color-declaration/);
    assert.match(result.stderr, /raw-spacing-declaration/);
    assert.match(
      result.stderr,
      /fail\s+packages\/ui\/src\/sample\.css:1\s+raw-color-declaration/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('flags a comment that states the wrong token colour', () => {
  const root = createFixture();
  try {
    write(
      root,
      'packages/design-system/src/theme.css',
      ':root {\n  --color-surface: var(--color-primary); /* #000000 */\n}\n',
    );
    const result = run(root, CLEAN_SOURCE);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /comment-drift/);
    assert.match(
      result.stderr,
      /comment states #000000 but --color-surface is #123456/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ── Allowlist coverage ───────────────────────────────────────

const REM_SOURCE =
  'export const Sample = () => <div className="max-w-[28rem]" />;\n';

const baselineEntry = (overrides = {}) => ({
  file: 'apps/frontend/portal/src/Sample.tsx',
  line: 1,
  rule: 'arbitrary-rem',
  issue: 232,
  reason: 'tracked baseline',
  ...overrides,
});

const writeAllowlist = (root, entries) => {
  const path = join(root, 'allowlist.json');
  writeFileSync(path, JSON.stringify(entries));
  return path;
};

test('an allowlist entry suppresses the exact file:line:rule finding', () => {
  const root = createFixture();
  try {
    const result = run(root, REM_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [baselineEntry()]),
    });

    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /token-check: 1 allowlisted finding\(s\) \(#232\)/,
    );
    assert.match(result.stdout, /token-check: OK/);
    assert.doesNotMatch(result.stderr, /arbitrary-rem/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an allowlist entry does not suppress another line or another rule', () => {
  const root = createFixture();
  try {
    const otherLine = run(root, REM_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [baselineEntry({ line: 2 })]),
    });

    assert.equal(otherLine.status, 1);
    assert.match(
      otherLine.stderr,
      /fail\s+apps\/frontend\/portal\/src\/Sample\.tsx:1\s+arbitrary-rem/,
    );

    const otherRule = run(root, REM_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [
        baselineEntry({ rule: 'arbitrary-named-color' }),
      ]),
    });

    assert.equal(otherRule.status, 1);
    assert.match(
      otherRule.stderr,
      /fail\s+apps\/frontend\/portal\/src\/Sample\.tsx:1\s+arbitrary-rem/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('allowlisted findings produce no annotation, unsuppressed ones still do', () => {
  const root = createFixture();
  try {
    const result = run(root, VIOLATING_SOURCE, {
      GITHUB_ACTIONS: 'true',
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [baselineEntry({ line: 2 })]),
    });

    assert.equal(result.status, 1);
    assert.match(
      result.stdout,
      /token-check: 1 allowlisted finding\(s\) \(#232\)/,
    );
    assert.doesNotMatch(result.stdout, /title=Design token arbitrary-rem::/);
    assert.doesNotMatch(result.stderr, /arbitrary-rem/);
    assert.match(
      result.stdout,
      /::error file=apps\/frontend\/portal\/src\/Sample\.tsx,line=2,title=Design token arbitrary-named-color::/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a baseline entry suppresses one finding, not every finding on the line', () => {
  const root = createFixture();
  try {
    const result = run(
      root,
      'export const Sample = () => <div className="max-w-[28rem] min-w-[10rem]" />;\n',
      { TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [baselineEntry()]) },
    );

    assert.equal(result.status, 1);
    assert.match(
      result.stdout,
      /token-check: 1 allowlisted finding\(s\) \(#232\)/,
    );
    assert.match(
      result.stderr,
      /fail\s+apps\/frontend\/portal\/src\/Sample\.tsx:1\s+arbitrary-rem/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an allowlist count suppresses that many findings on the same line', () => {
  const root = createFixture();
  try {
    const result = run(
      root,
      'export const Sample = () => <div className="max-w-[28rem] min-w-[10rem]" />;\n',
      {
        TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [
          baselineEntry({ count: 2 }),
        ]),
      },
    );

    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /token-check: 2 allowlisted finding\(s\) \(#232\)/,
    );
    assert.match(result.stdout, /token-check: OK/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a caller allowlist override does not leak into a clean fixture', () => {
  const root = createFixture();
  const previous = process.env.TOKEN_CHECK_ALLOWLIST;
  try {
    process.env.TOKEN_CHECK_ALLOWLIST = join(root, 'absent.json');
    const result = run(root, CLEAN_SOURCE);

    assert.equal(result.status, 0);
    assert.match(result.stdout, /token-check: OK/);
  } finally {
    if (previous === undefined) delete process.env.TOKEN_CHECK_ALLOWLIST;
    else process.env.TOKEN_CHECK_ALLOWLIST = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

test('a missing allowlist file is an input error', () => {
  const root = createFixture();
  try {
    const result = run(root, CLEAN_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: join(root, 'absent.json'),
    });

    assert.equal(result.status, 2);
    assert.match(
      result.stderr,
      /token-check: allowlist not found: .*absent\.json/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a malformed allowlist file is an input error', () => {
  const root = createFixture();
  try {
    const path = join(root, 'allowlist.json');
    writeFileSync(path, '{ not json');
    const notJson = run(root, CLEAN_SOURCE, { TOKEN_CHECK_ALLOWLIST: path });

    assert.equal(notJson.status, 2);
    assert.match(notJson.stderr, /allowlist is not valid JSON/);

    const notArray = run(root, CLEAN_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, { entries: [] }),
    });

    assert.equal(notArray.status, 2);
    assert.match(notArray.stderr, /must be a JSON array of entries/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an allowlist entry without an issue or reason is rejected', () => {
  const root = createFixture();
  try {
    const noIssue = run(root, CLEAN_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [
        { ...baselineEntry(), issue: undefined },
      ]),
    });

    assert.equal(noIssue.status, 2);
    assert.match(
      noIssue.stderr,
      /token-check: allowlist entry 1 needs an issue number/,
    );

    const noReason = run(root, CLEAN_SOURCE, {
      TOKEN_CHECK_ALLOWLIST: writeAllowlist(root, [
        { ...baselineEntry(), reason: '  ' },
      ]),
    });

    assert.equal(noReason.status, 2);
    assert.match(
      noReason.stderr,
      /token-check: allowlist entry 1 needs a reason/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
