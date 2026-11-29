#!/usr/bin/env node
/**
 * Checks over the translation catalogue. Keys are judged on four axes:
 *
 * Naming (blocking) — every top-level UI locale file declares exactly one top-level key, equal to
 * its filename in camelCase, and no two files in a locale declare the same key (the per-locale
 * merge is a shallow `Object.assign`, so a duplicate would silently overwrite). Below the top key,
 * group segments are camelCase and leaves are snake_case; `errorMessage.<CODE>` leaves are
 * UPPER_SNAKE because they mirror server codes.
 *
 * Usage (blocking) — every key referenced by the portal, `frontend-core` or the shared schemas
 * exists in every locale. References are `t('literal')` calls plus key-like string literals whose
 * first segment is a catalogue group, which is how keys held in constants or option maps are found.
 * Backend sources are deliberately not scanned; menu labels the backend writes as data are listed in
 * RUNTIME_MENU_KEYS so they are not reported as dead.
 *
 * Dead keys (warning) — a defined leaf that no source reference reaches. `errorMessage.*` is
 * excluded because the server emits those codes dynamically.
 *
 * Template keys (blocking) — `t(`...`)` hides its key from static analysis. The only accepted
 * template is `errorMessage.${code}` in the error boundary: server codes are dynamic and cannot be
 * enumerated. Every other template fails the gate; use a literal key or a literal map instead.
 *
 * Duplicate values (advisory) — a key added or changed by this diff whose value already exists
 * under another key. Only the current diff is compared, and only `--strict` fails the run.
 *
 * Usage: node scripts/check-i18n-keys.mjs [--base <git-ref>] [--strict]
 * Exit 0 = no blocking finding, 1 = naming/missing-key/template-key finding (or duplicate value
 * with `--strict`), 2 = input error.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const localesDir = path.join(repoRoot, 'packages/i18n/locales');
const sourceDirs = [
  path.join(repoRoot, 'apps/frontend/portal/src'),
  path.join(repoRoot, 'packages/frontend-core/src'),
];
const sharedSchemaDir = path.join(repoRoot, 'packages/shared/types');

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);
/** Values shorter than this are too generic to recommend sharing. */
const MIN_SHAREABLE_VALUE = 3;

const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;
const SNAKE_CASE = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const UPPER_SNAKE_CASE = /^[A-Z0-9_]+$/;
const UI_LOCALE_FILE = /^[a-z][a-zA-Z0-9]*\.json$/;
const ERROR_CODE_ROOT = 'errorMessage';

const argv = process.argv.slice(2);
const baseIndex = argv.indexOf('--base');
const baseRef = baseIndex === -1 ? 'HEAD~1' : argv[baseIndex + 1];
const strict = argv.includes('--strict');
const isAnnotated = Boolean(process.env.GITHUB_ACTIONS);

if (baseIndex !== -1 && !argv[baseIndex + 1]) {
  console.error('i18n-keys: --base requires a git ref');
  process.exit(2);
}

const relativeToRepo = (absolutePath) =>
  path.relative(repoRoot, absolutePath).replace(/\\/g, '/');

/**
 * Every key a locale defines, the keys whose value is an object or an array (read with
 * `returnObjects: true`), the leaf values, and the parsed files for naming checks and the
 * duplicate-value diff.
 */
function readLocale(locale) {
  const dir = path.join(localesDir, locale);
  const keys = new Set();
  const objects = new Set();
  const values = new Map();
  const byFile = new Map();
  const documents = [];

  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.json')) continue;
    const relativePath = relativeToRepo(path.join(dir, file));
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    let document;
    try {
      const parsed = JSON.parse(text);
      // The catalogue root must be an object; `null` or an array would either
      // throw on the next property read or flatten into nonsense keys.
      document =
        parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed
          : { __parseError: 'top-level value must be a JSON object' };
    } catch (error) {
      document = { __parseError: error.message };
    }
    documents.push({ file, relativePath, document, text });
    if (document.__parseError) continue;

    const flattened = new Map();
    const walk = (value, prefix) => {
      for (const [key, child] of Object.entries(value)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (child && typeof child === 'object') {
          objects.add(full);
          walk(child, full);
        } else {
          keys.add(full);
          flattened.set(full, child);
          values.set(full, child);
        }
      }
    };
    walk(document, '');
    byFile.set(relativePath, flattened);
  }

  return { keys, objects, values, byFile, documents };
}

const locales = fs.readdirSync(localesDir).sort();
const localeKeys = Object.fromEntries(locales.map((l) => [l, readLocale(l)]));

// --- 0. File and key naming ----------------------------------------------------------------
const naming = [];

// Best-effort source line for a key: the first `"key":` in the file. A naming
// annotation without a line cannot point at the offending key.
const lineOfKey = (text, key) => {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`"${escaped}"\\s*:`).exec(text);
  return match ? text.slice(0, match.index).split('\n').length : 1;
};

const checkNaming = (relativePath, document, text, seenTopKeys) => {
  const topKeys = Object.keys(document);
  if (topKeys.length !== 1) {
    naming.push({
      file: relativePath,
      key: topKeys.join(', ') || '(none)',
      reason: 'a locale file declares exactly one top-level key',
      line: topKeys.length ? lineOfKey(text, topKeys[0]) : 1,
    });
    return;
  }

  const [topKey] = topKeys;
  const topLine = lineOfKey(text, topKey);
  const filename = path.basename(relativePath, '.json');
  if (topKey !== filename) {
    naming.push({
      file: relativePath,
      key: topKey,
      reason: `top-level key must equal the filename (${filename})`,
      line: topLine,
    });
  }
  if (!CAMEL_CASE.test(topKey)) {
    naming.push({
      file: relativePath,
      key: topKey,
      reason: 'top-level key must be camelCase',
      line: topLine,
    });
  }
  if (seenTopKeys.has(topKey)) {
    naming.push({
      file: relativePath,
      key: topKey,
      reason: `top-level key already declared in ${seenTopKeys.get(topKey)}`,
      line: topLine,
    });
  } else {
    seenTopKeys.set(topKey, relativePath);
  }

  const walk = (value, parts) => {
    if (Array.isArray(value)) {
      // Array indices are not key segments; only the shapes inside them matter.
      value.forEach((item) => {
        if (item && typeof item === 'object') walk(item, parts);
      });
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      const pathParts = [...parts, key];
      const full = pathParts.join('.');
      if (child && typeof child === 'object') {
        const isErrorCode =
          pathParts.length === 2 && parts[0] === ERROR_CODE_ROOT;
        if (!isErrorCode && !CAMEL_CASE.test(key)) {
          naming.push({
            file: relativePath,
            key: full,
            reason: 'group segment must be camelCase',
            line: lineOfKey(text, key),
          });
        }
        walk(child, pathParts);
      } else if (parts[0] === ERROR_CODE_ROOT && pathParts.length === 2) {
        if (!UPPER_SNAKE_CASE.test(key)) {
          naming.push({
            file: relativePath,
            key: full,
            reason: 'error-code leaf must be UPPER_SNAKE_CASE',
            line: lineOfKey(text, key),
          });
        }
      } else if (!SNAKE_CASE.test(key)) {
        naming.push({
          file: relativePath,
          key: full,
          reason: 'leaf must be snake_case',
          line: lineOfKey(text, key),
        });
      }
    }
  };
  walk(document, []);
};

for (const locale of locales) {
  const seenTopKeys = new Map();
  for (const { file, relativePath, document, text } of localeKeys[locale]
    .documents) {
    if (!UI_LOCALE_FILE.test(file)) {
      naming.push({
        file: relativePath,
        key: path.basename(file, '.json'),
        reason: 'UI locale filename must be camelCase',
        line: 1,
      });
      continue;
    }
    if (document.__parseError) {
      naming.push({
        file: relativePath,
        key: file,
        reason: `invalid JSON (${document.__parseError})`,
        line: 1,
      });
      continue;
    }
    checkNaming(relativePath, document, text, seenTopKeys);
  }
}

// --- 1. Usage -------------------------------------------------------------------------------
const definedKeys = new Set(
  locales.flatMap((locale) => [...localeKeys[locale].keys]),
);

const used = new Map();
const remember = (key, file, asObject = false) => {
  if (!used.has(key)) used.set(key, { files: new Set(), asObject });
  used.get(key).files.add(file);
  if (asObject) used.get(key).asObject = true;
};

const topLevelKeys = new Set();
for (const locale of locales) {
  for (const { document } of localeKeys[locale].documents) {
    if (document.__parseError) continue;
    const [topKey] = Object.keys(document);
    if (topKey) topLevelKeys.add(topKey);
  }
}

const escapeForRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const topLevelAlternation = [...topLevelKeys]
  .sort((a, b) => b.length - a.length)
  .map(escapeForRegExp)
  .join('|');
const KEY_LIKE_LITERAL = new RegExp(
  `(['"])((?:${topLevelAlternation})\\.[A-Za-z0-9_$.-]+)\\1`,
  'g',
);

function collectSourceFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'build', 'dist', 'coverage'].includes(entry.name))
      continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectSourceFiles(full));
    else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) files.push(full);
  }
  return files;
}

const sourceFiles = [...sourceDirs, sharedSchemaDir].flatMap((dir) =>
  collectSourceFiles(dir),
);

for (const file of sourceFiles) {
  const relativePath = relativeToRepo(file);
  const source = fs.readFileSync(file, 'utf8');

  for (const match of source.matchAll(
    /\bt\(\s*['"]([a-zA-Z][\w.]*)['"]([^)]*)\)/g,
  )) {
    // A key read with `returnObjects: true` names a document, not a leaf.
    remember(
      match[1],
      relativePath,
      /returnObjects\s*:\s*true/.test(match[2] ?? ''),
    );
  }

  if (file.startsWith(sharedSchemaDir) && file.endsWith('.test.ts')) continue;
  for (const match of source.matchAll(KEY_LIKE_LITERAL)) {
    // Only a literal that names a defined key is a usage; prose and mocked labels are not.
    if (definedKeys.has(match[2])) remember(match[2], relativePath);
  }
}

// --- 2. Missing keys ------------------------------------------------------------------------
const missing = [];
for (const [key, { files, asObject }] of used) {
  const broken = locales.filter((locale) => {
    const { keys, objects } = localeKeys[locale];
    if (asObject) return !objects.has(key) && !keys.has(key);
    if (keys.has(key)) return false;
    // i18next resolves plurals through the `_one` / `_other` suffixes.
    const base = key.replace(/_(one|other)$/, '');
    return !(
      keys.has(base) ||
      keys.has(`${base}_one`) ||
      keys.has(`${base}_other`)
    );
  });
  if (broken.length) {
    missing.push({ key, broken, files: [...files] });
  }
}

// --- 3. Unused keys (warning) ---------------------------------------------------------------
// Menu labels written by data rather than source: bootstrap appends `auth.logout` to the menu, and
// the MongoDB `Menu` rows carry the rest (`auth.auth` is the nav's sign-in/sign-up item). The portal
// translates whatever label a row holds, and backend sources are intentionally not scanned, so the
// runtime menu keys are allowlisted by hand and kept as narrow as possible.
const RUNTIME_MENU_KEYS = new Set(['auth.logout', 'auth.auth']);

const objectPrefixes = [...used.entries()]
  .filter(([, { asObject }]) => asObject)
  .map(([key]) => `${key}.`);

const isUsed = (key) => {
  if (used.has(key)) return true;
  if (used.has(key.replace(/_(one|other)$/, ''))) return true;
  return objectPrefixes.some((prefix) => key.startsWith(prefix));
};

// `common.*` is skipped as well: the portal menu renders labels stored in the MongoDB `Menu`
// collection (`t(item.label)` in useMenuNavigation), so a `common.*` key can be live with no
// source reference. Naming and missing-key checks still apply to those keys.
const DYNAMIC_MENU_PREFIX = 'common.';

const unused = [...definedKeys]
  .filter((key) => !key.startsWith(`${ERROR_CODE_ROOT}.`))
  .filter((key) => !key.startsWith(DYNAMIC_MENU_PREFIX))
  .filter((key) => !RUNTIME_MENU_KEYS.has(key))
  .filter((key) => !isUsed(key))
  .sort();

// --- 4. Template-literal keys (blocking, error codes excepted) ------------------------------
// The only accepted template is the documented `errorMessage.${code}` form: a
// static error key in a template is still a hidden key.
const DYNAMIC_ERROR_CODE = new RegExp(`^${ERROR_CODE_ROOT}\\.\\$\\{[^}]+\\}$`);
const templateKeys = [];
for (const file of sourceFiles) {
  const relativePath = relativeToRepo(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/\bt\(\s*`([^`]*)`/g)) {
    if (DYNAMIC_ERROR_CODE.test(match[1])) continue;
    const line = source.slice(0, match.index).split('\n').length;
    templateKeys.push(`${relativePath}:${line}`);
  }
}

// --- Reporting ------------------------------------------------------------------------------
console.log(
  `i18n-keys: ${used.size} key(s) used, ${locales.length} locale(s), ${definedKeys.size} key(s) defined`,
);

const annotate = (command) => {
  if (isAnnotated) console.log(command);
};

if (naming.length > 0) {
  for (const { file, key, reason, line } of naming) {
    console.error(`naming  ${file}:${line}  ${key}  — ${reason}`);
    annotate(
      `::error file=${file},line=${line},title=i18n naming::${key} — ${reason}`,
    );
  }
  console.error(`i18n-naming: ${naming.length} naming violation(s).`);
}

if (missing.length > 0) {
  for (const { key, broken, files } of missing.sort((a, b) =>
    a.key.localeCompare(b.key),
  )) {
    console.error(`fail  ${key}  missing in ${broken.join(', ')}`);
    console.error(`      used in ${files.join(', ')}`);
    annotate(
      `::error file=${files[0]},title=i18n missing::${key} missing in ${broken.join(', ')}`,
    );
  }
}

if (unused.length > 0) {
  for (const key of unused) {
    const count = locales.filter((locale) =>
      localeKeys[locale].keys.has(key),
    ).length;
    console.log(`unused  ${key}  (${count} locale(s))`);
  }
  console.log(
    `i18n-unused: ${unused.length} key(s) with no source reference (errorMessage excluded).`,
  );
}

if (templateKeys.length > 0) {
  for (const location of templateKeys) {
    console.error(
      `template-key  ${location}  — replace the template literal with a literal key`,
    );
    const separator = location.lastIndexOf(':');
    annotate(
      `::error file=${location.slice(0, separator)},line=${location.slice(separator + 1)},title=i18n template key::replace the template with a literal key`,
    );
  }
  console.error(
    `i18n-template-keys: ${templateKeys.length} call site(s) hide their key in a template literal.`,
  );
}

/** The same file at the base commit, or null when git cannot answer (shallow clone, new file). */
function readBaseFile(relativePath) {
  try {
    const raw = execFileSync('git', ['show', `${baseRef}:${relativePath}`], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const flattened = new Map();
    const walk = (value, prefix) => {
      for (const [key, child] of Object.entries(value)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (child && typeof child === 'object') walk(child, full);
        else flattened.set(full, child);
      }
    };
    walk(JSON.parse(raw), '');
    return flattened;
  } catch {
    return null;
  }
}

// --- 5. Duplicate values introduced by this diff --------------------------------------------
const duplicates = [];
let comparedLocales = 0;

for (const locale of locales) {
  const { values, byFile } = localeKeys[locale];
  const valueIndex = new Map();
  for (const [key, value] of values) {
    if (!valueIndex.has(value)) valueIndex.set(value, []);
    valueIndex.get(value).push(key);
  }

  let comparable = false;
  for (const [relativePath, flattened] of byFile) {
    const base = readBaseFile(relativePath);
    if (base === null) continue;
    comparable = true;

    for (const [key, value] of flattened) {
      if (base.get(key) === value) continue; // unchanged
      if (typeof value !== 'string') continue;
      if (value.trim().length < MIN_SHAREABLE_VALUE) continue;
      // Interpolated sentences are not interchangeable even when they read the same.
      if (value.includes('${')) continue;

      const others = (valueIndex.get(value) ?? []).filter(
        (candidate) => candidate !== key,
      );
      if (others.length === 0) continue;
      duplicates.push({ locale, key, others: others.slice(0, 3), value });
    }
  }
  if (comparable) comparedLocales += 1;
}

if (comparedLocales === 0) {
  console.log(
    `i18n-duplicates: skipped — git cannot resolve "${baseRef}" (needs full history)`,
  );
} else if (duplicates.length === 0) {
  console.log(
    `i18n-duplicates: no new duplicate value (base ${baseRef}, ${comparedLocales} locale(s))`,
  );
} else {
  for (const { locale, key, others, value } of duplicates) {
    const line = `${locale}  "${key}" == "${others.join('", "')}"  → "${value}"`;
    console.log(`duplicate-value  ${line}`);
    if (isAnnotated) {
      console.log(
        `::warning title=Duplicate translation value::${line}. Promote the shared sentence to common.* and reference it from both keys.`,
      );
    }
  }
  console.log(
    `i18n-duplicates: ${duplicates.length} new duplicate value(s) across ${new Set(duplicates.map((d) => d.locale)).size} locale(s).`,
  );
  if (strict) process.exit(1);
}

if (naming.length > 0 || missing.length > 0 || templateKeys.length > 0) {
  process.exit(1);
}

console.log('i18n-keys: OK');
