#!/usr/bin/env node
// Design-token gate for the CSS token sources.
//
// The class-name rules live in the ESLint plugin
// (@pawhaven/eslint-plugin-design-colors), which reads the same CSS files.
// What is left here is what ESLint cannot see: the CSS itself.
//
// Checks:
//   raw-hex        a colour written down instead of read from a token
//   px-arbitrary   a px value inside an arbitrary value
//   palette-name   a raw Tailwind palette name
//   var-bypass     a design token read through var() inside an arbitrary value
//   comment-drift  a trailing comment that states a colour the token no longer has
//
// Exit 0 = clean, 1 = violation, 2 = input error.
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative, resolve, sep } = require('node:path');

const defaultRepoRoot = resolve(__dirname, '..', '..', '..');
const repoRoot = process.env.TOKEN_CHECK_ROOT
  ? resolve(process.env.TOKEN_CHECK_ROOT)
  : defaultRepoRoot;

// The token sources. Every path must exist: a token source that moved is a
// gate that no longer guards anything.
const TOKEN_DIRS = [
  'packages/design-system/src/tokens',
  'packages/design-system/src/theme.css',
  'apps/frontend/portal/src/shared/utils/rescue-status/rescueStatusColors.css',
];

// The file the comment/value drift check reads.
const THEME_SOURCE = 'packages/design-system/src/theme.css';

// CSS files covered by the design-token gate. The PDF stylesheet is included
// explicitly because its generated runtime tokens are synced from this package
// during document-service prebuild; source CSS must not hard-code palette values.
const CSS_DIRS = [
  'packages/design-system',
  'packages/ui',
  'packages/frontend-core',
  'apps/frontend',
  'apps/backend/document-service/src/modules/pdf/engine/index.css',
];

// The primitive palette is the one place a colour may be written down: it is
// the definition every other file reads from.
const PRIMITIVE_DIRS = ['packages/design-system/src/tokens'];

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
]);

// Named CSS colours a colour utility must not hard-code inside an arbitrary value. `transparent`
// is included because it is still a raw colour choice; hex colours are covered by
// `arbitrary-hex-color`, and values such as `bg-[url(...)]` or `bg-[var(...)]` never match.
const NAMED_COLORS = [
  'transparent',
  'black',
  'white',
  'red',
  'green',
  'blue',
  'yellow',
  'orange',
  'purple',
  'pink',
  'gray',
  'grey',
  'brown',
  'cyan',
  'magenta',
  'lime',
  'navy',
  'teal',
  'olive',
  'maroon',
  'silver',
  'gold',
  'indigo',
  'violet',
  'beige',
  'ivory',
  'khaki',
  'coral',
  'salmon',
  'orchid',
  'plum',
  'tan',
  'azure',
  'aqua',
  'fuchsia',
  'goldenrod',
  'turquoise',
  'lavender',
  'crimson',
  'chocolate',
  'chartreuse',
];
const COLOR_UTILITIES =
  'text|bg|border|ring|outline|shadow|fill|stroke|from|via|to|decoration|placeholder|divide|accent|caret';
const arbitraryNamedColor = (flags = '') =>
  new RegExp(
    `\\b(?:${COLOR_UTILITIES})-\\[(?:${NAMED_COLORS.join('|')})\\]`,
    flags,
  );

const CSS_RULES = [
  {
    id: 'raw-hex',
    pattern: /#[0-9a-fA-F]{3,8}\b/,
    message: 'raw hex colour — read the colour from a design token',
  },
  {
    id: 'px-arbitrary',
    pattern: /-\[[0-9]*\.?[0-9]+px\]/,
    message: 'px in an arbitrary value — use a design token or rem',
  },
  {
    id: 'arbitrary-rem',
    pattern: /-\[[0-9]*\.?[0-9]+(?:rem|em)\]/,
    message: 'rem/em in an arbitrary value — use a design token',
  },
  {
    id: 'arbitrary-named-color',
    pattern: arbitraryNamedColor(),
    message:
      'named CSS colour in an arbitrary value — use a semantic design token',
  },
  {
    id: 'palette-name',
    pattern:
      /\b(?:text|bg|border|ring|outline|fill|stroke|from|via|to|decoration|placeholder|divide|shadow)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|brown)-\d+\b/,
    message: 'raw Tailwind palette name — use a semantic token',
  },
  {
    id: 'arbitrary-hex-color',
    pattern:
      /\b(?:text|bg|border|ring|outline|shadow|fill|stroke|from|via|to)-\[#[0-9a-fA-F]{3,8}\]/,
    message: 'arbitrary hex colour — use a semantic design token',
  },
  {
    id: 'raw-radius',
    pattern: /\brounded-(?:xs|sm|md|lg|xl|2xl|3xl)(?:\/\d+)?\b/,
    message: 'raw radius utility — use the approved radius token',
  },
  {
    id: 'arbitrary-radius',
    pattern: /\brounded-\[[^\]]+\]/,
    message: 'arbitrary radius — use the approved radius token',
  },
  {
    id: 'var-bypass',
    pattern:
      /(bg|text|border|ring|outline|shadow|accent|caret|fill|stroke|placeholder|decoration)-\[var\(--color-/,
    message:
      'CSS-variable bypass — use the design token utility class directly',
  },
];

const failures = [];
const isAnnotated = Boolean(process.env.GITHUB_ACTIONS);

function fail(file, line, ruleId, message) {
  failures.push({ file, line, ruleId, message });
}

// ── Sources ──────────────────────────────────────────────────

// Every CSS file behind one configured path, or null when the path is gone.
function collectCssFiles(target) {
  const absolute = join(repoRoot, target);
  if (!existsSync(absolute)) return null;
  if (statSync(absolute).isFile()) {
    return absolute.endsWith('.css') ? [absolute] : [];
  }
  const found = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = join(absolute, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectCssFiles(relative(repoRoot, child)));
    } else if (entry.name.endsWith('.css')) {
      found.push(child);
    }
  }
  return found;
}

// The comments are replaced by spaces, so the line numbers of the code that
// follows them stay the same.
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  );
}

function isPrimitive(file) {
  const path = file.split(sep).join('/');
  return PRIMITIVE_DIRS.some((dir) => path.startsWith(`${dir}/`));
}

// ── Token values ─────────────────────────────────────────────

const tokenValues = new Map();

// The colour a token resolves to, or null when it does not resolve to one.
function resolveHex(name, seen = new Set()) {
  if (seen.has(name)) return null;
  seen.add(name);
  const value = tokenValues.get(name);
  if (value === undefined) return null;
  const reference = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value);
  if (reference) return resolveHex(reference[1], seen);
  const hex = /^#([0-9a-fA-F]{3,8})$/.exec(value);
  return hex ? `#${hex[1].toLowerCase()}` : null;
}

// ── The checks ───────────────────────────────────────────────

// A trailing comment that states a hex must state the hex the token has.
function checkCommentDrift(file) {
  const css = readFileSync(file, 'utf8');
  const declarations = /(--[\w-]+)\s*:\s*([^;]*);[ \t]*\/\*([\s\S]*?)\*\//g;
  for (const match of css.matchAll(declarations)) {
    const [, name, , comment] = match;
    const stated = comment.match(/#[0-9a-fA-F]{3,8}\b/);
    if (!stated) continue;
    const resolved = resolveHex(name);
    if (resolved === null) {
      fail(
        relative(repoRoot, file),
        lineOf(css, match.index),
        'comment-drift',
        `comment states ${stated[0]} but ${name} does not resolve to a colour`,
      );
      continue;
    }
    if (resolved !== stated[0].toLowerCase()) {
      fail(
        relative(repoRoot, file),
        lineOf(css, match.index),
        'comment-drift',
        `comment states ${stated[0]} but ${name} is ${resolved}`,
      );
    }
  }
}

function lineOf(css, offset) {
  let line = 1;
  for (let i = 0; i < offset; i++) {
    if (css[i] === '\n') line++;
  }
  return line;
}

// ── Run ──────────────────────────────────────────────────────

const tokenFiles = [];
for (const dir of TOKEN_DIRS) {
  const files = collectCssFiles(dir);
  if (files === null) {
    console.error(`token-check: token source not found: ${dir}`);
    process.exit(2);
  }
  tokenFiles.push(...files);
}

for (const file of tokenFiles) {
  const css = readFileSync(file, 'utf8');
  for (const match of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokenValues.set(match[1], match[2].replace(/\s+/g, ' ').trim());
  }
}

let filesScanned = 0;
for (const dir of CSS_DIRS) {
  const files = collectCssFiles(dir);
  if (files === null) {
    console.error(`token-check: CSS directory not found: ${dir}`);
    process.exit(2);
  }
  for (const file of files) {
    filesScanned++;
    const rel = relative(repoRoot, file);
    const code = stripComments(readFileSync(file, 'utf8'));
    const lines = code.split('\n');
    for (const rule of CSS_RULES) {
      if (rule.id === 'raw-hex' && isPrimitive(rel)) continue;
      lines.forEach((text, index) => {
        if (rule.pattern.test(text)) {
          fail(rel, index + 1, rule.id, rule.message);
        }
      });
    }
  }
}

// Source-code counterpart of the CSS token gate. This replaces the former
// check-design-token-usage.mjs so all design-token enforcement has one entry point.
const SOURCE_SCOPES = [
  'packages/design-system/src',
  'packages/ui/src',
  'packages/frontend-core/src',
  'apps/frontend/portal/src',
  'apps/backend/document-service/src/modules/pdf',
];
const SOURCE_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
]);
const SOURCE_RULES = [
  {
    id: 'raw-hex',
    pattern: /#[0-9a-fA-F]{3,8}\b/g,
    message: 'raw hex colour — read the colour from a design token',
  },
  {
    id: 'raw-palette',
    pattern:
      /\b(?:text|bg|border|ring|outline|fill|stroke|from|via|to|decoration|placeholder|divide|shadow)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|brown)-\d+\b/g,
    message: 'raw Tailwind palette name — use a semantic token',
  },
  {
    id: 'px-arbitrary',
    pattern: /-\[[0-9]*\.?[0-9]+px\]/g,
    message: 'px in an arbitrary value — use a design token or rem',
  },
  {
    id: 'arbitrary-rem',
    pattern: /-\[[0-9]*\.?[0-9]+(?:rem|em)\]/g,
    message: 'rem/em in an arbitrary value — use a design token',
  },
  {
    id: 'arbitrary-named-color',
    pattern: arbitraryNamedColor('g'),
    message:
      'named CSS colour in an arbitrary value — use a semantic design token',
  },
  {
    id: 'var-bypass',
    pattern:
      /(bg|text|border|ring|outline|shadow|accent|caret|fill|stroke|placeholder|decoration)-\[var\(--color-/g,
    message:
      'CSS-variable bypass — use the design token utility class directly',
  },
  {
    id: 'arbitrary-hex-color',
    pattern:
      /\b(?:text|bg|border|ring|outline|shadow|fill|stroke|from|via|to)-\[#[0-9a-fA-F]{3,8}\]/g,
    message: 'arbitrary hex colour — use a semantic design token',
  },
  {
    id: 'raw-radius',
    pattern: /\brounded-(?:xs|sm|md|lg|xl|2xl|3xl)(?:\/\d+)?\b/g,
    message: 'raw radius utility — use the approved radius token',
  },
  {
    id: 'arbitrary-radius',
    pattern: /\brounded-\[[^\]]+\]/g,
    message: 'arbitrary radius — use the approved radius token',
  },
];

function stripSourceComments(source) {
  const output = source.split('');
  let state = 'code';

  for (let index = 0; index < source.length; index++) {
    const current = source[index];
    const next = source[index + 1];

    if (state === 'code') {
      if (current === "'" || current === '"' || current.charCodeAt(0) === 96) {
        state = current;
      } else if (current === '/' && next === '/') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'line-comment';
      } else if (current === '/' && next === '*') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'block-comment';
      }
      continue;
    }

    if (state === 'line-comment') {
      if (current === '\n') {
        state = 'code';
      } else {
        output[index] = ' ';
      }
      continue;
    }

    if (state === 'block-comment') {
      if (current === '*' && next === '/') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'code';
      } else if (current !== '\n') {
        output[index] = ' ';
      }
      continue;
    }

    if (current === '\\') {
      index++;
      continue;
    }
    if (current === state) state = 'code';
  }

  return output.join('');
}

function collectSourceFiles(target) {
  const absolute = join(repoRoot, target);
  if (!existsSync(absolute)) return null;
  if (statSync(absolute).isFile()) {
    const extension = absolute.slice(absolute.lastIndexOf('.'));
    return SOURCE_EXTENSIONS.has(extension) ? [absolute] : [];
  }
  const found = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = join(absolute, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectSourceFiles(relative(repoRoot, child)));
    } else {
      const extension = entry.name.slice(entry.name.lastIndexOf('.'));
      if (SOURCE_EXTENSIONS.has(extension)) found.push(child);
    }
  }
  return found;
}

let sourceFilesScanned = 0;
for (const scope of SOURCE_SCOPES) {
  const files = collectSourceFiles(scope);
  if (files === null) {
    console.error('token-check: source scope not found: ' + scope);
    process.exit(2);
  }
  for (const file of files) {
    sourceFilesScanned++;
    const rel = relative(repoRoot, file).split(sep).join('/');
    const original = readFileSync(file, 'utf8');
    const code = stripSourceComments(original);
    const lines = code.split('\n');
    lines.forEach((line, index) => {
      for (const rule of SOURCE_RULES) {
        if (
          rule.id === 'raw-hex' &&
          rel.startsWith('packages/design-system/src/tokens/')
        )
          continue;
        rule.pattern.lastIndex = 0;
        for (const match of line.matchAll(rule.pattern)) {
          fail(rel, index + 1, rule.id, rule.message + ' (' + match[0] + ')');
        }
      }
    });
  }
}

checkCommentDrift(join(repoRoot, THEME_SOURCE));

console.log(
  `token-check: ${filesScanned} CSS files and ${sourceFilesScanned} source files scanned, ${tokenValues.size} tokens loaded`,
);

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(
      `fail  ${failure.file}:${failure.line}  ${failure.ruleId}: ${failure.message}`,
    );
    if (isAnnotated) {
      console.log(
        `::error file=${failure.file},line=${failure.line},title=Design token ${failure.ruleId}::${failure.message}`,
      );
    }
  }
  process.exit(1);
}

console.log('token-check: OK');
