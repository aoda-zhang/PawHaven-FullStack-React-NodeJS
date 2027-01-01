#!/usr/bin/env node
// Architecture boundary check for PawHaven. Pure Node, zero dependencies, no
// assumption of rg/jq. Scans imports recursively and fails on violations.
// Exit 1 = violation.
//
// Rule sources (cited per rule):
// - A1: PawHaven-Frontend-Architecture.md §3.3 (Package Dependency Rules) and
//   service-boundaries.md §1 (The four services) + §9 (Frontend axis).
// - A2: docs/context/frontend-architecture.md §3 (Feature and Page isolation).
// - A3: service-boundaries.md §5 (core-service: "Cross-module imports exist
//   in exactly one place").
// - A4: frontend-portal.md ("There is no `apps/frontend/admin`") and
//   service-boundaries.md §9 ("apps/frontend/portal is the only frontend app").
// - A5: docs/context/frontend-architecture.md §3 (Shared is the bottom Portal layer).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = process.env.PAWHAVEN_REPO_ROOT
  ? resolve(process.env.PAWHAVEN_REPO_ROOT)
  : resolve(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
  '.pi',
  'npm',
]);

function collectSource(dir, exts) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      out.push(...collectSource(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const TS_EXTS = ['.ts', '.tsx', '.mts', '.cts'];

// ---------------------------------------------------------------------------
// A1. Package direction.
//
// Sources: frontend-architecture §3.3; service-boundaries §1, §9.
// - `ui` must not reach frontend-core or features.
// - frontend-core must not reach features.
// - apps must not import each other.
// - backend services import packages only, never each other.
// - `shared` carries zero @pawhaven/* workspace dependencies.
// ---------------------------------------------------------------------------

function readPackageDeps(pkgDir) {
  const manifest = join(repoRoot, pkgDir, 'package.json');
  if (!existsSync(manifest)) return null;
  const json = JSON.parse(readFileSync(manifest, 'utf8'));
  return {
    ...(json.dependencies ?? {}),
    ...(json.peerDependencies ?? {}),
  };
}

const workspaceDep = (deps, name) =>
  deps && Object.keys(deps).some((d) => d === name || d.startsWith(`${name}/`));

// shared: zero @pawhaven/* workspace dependencies.
// Source: frontend-architecture §3.3 "@pawhaven/shared → Nothing".
{
  const deps = readPackageDeps('packages/shared');
  if (!deps) {
    failures.push('A1: packages/shared/package.json not found');
  } else {
    for (const dep of Object.keys(deps)) {
      if (dep.startsWith('@pawhaven/')) {
        failures.push(
          `A1: @pawhaven/shared depends on workspace package ${dep} — shared must have zero workspace dependencies (frontend-architecture §3.3)`,
        );
      }
    }
  }
}

// ui: must not depend on @pawhaven/frontend-core.
// Source: frontend-architecture §3.3 FORBIDDEN list.
{
  const deps = readPackageDeps('packages/ui');
  if (deps && workspaceDep(deps, '@pawhaven/frontend-core')) {
    failures.push(
      'A1: @pawhaven/ui depends on @pawhaven/frontend-core — forbidden (frontend-architecture §3.3: pure UI must not depend on the API layer)',
    );
  }
}

// Import-level checks: ui and frontend-core must not import features or apps,
// and apps must not import each other.
const UI_SRC = join(repoRoot, 'packages/ui/src');
const CORE_SRC = join(repoRoot, 'packages/frontend-core/src');
const PORTAL_SRC = join(repoRoot, 'apps/frontend/portal/src');

for (const file of collectSource(UI_SRC, TS_EXTS)) {
  const rel = relative(repoRoot, file);
  const body = readFileSync(file, 'utf8');
  for (const match of body.matchAll(
    /from\s+['"](@pawhaven\/frontend-core[^'"]*|@\/(?:app|features|pages)\/[^'"]*|apps\/[^'"]*)['"]/g,
  )) {
    failures.push(
      `A1: ${rel}: @pawhaven/ui imports "${match[1]}" — ui must reach only design-system and i18n (frontend-architecture §3.3, §4.2)`,
    );
  }
}

for (const file of collectSource(CORE_SRC, TS_EXTS)) {
  const rel = relative(repoRoot, file);
  const body = readFileSync(file, 'utf8');
  for (const match of body.matchAll(
    /from\s+['"](@\/(?:app|features|pages)\/[^'"]*|apps\/[^'"]*)['"]/g,
  )) {
    failures.push(
      `A1: ${rel}: @pawhaven/frontend-core imports "${match[1]}" — frontend-core must not reach features or apps (frontend-architecture §4.2)`,
    );
  }
}

// Apps must not import each other. Portal is the only app; a reference to
// another app's tree is a forbidden cross-app import.
for (const file of collectSource(join(repoRoot, 'apps/frontend'), TS_EXTS)) {
  const rel = relative(repoRoot, file);
  if (rel.includes('apps/frontend/portal/')) continue;
  const body = readFileSync(file, 'utf8');
  for (const match of body.matchAll(
    /from\s+['"]([^'"]*apps\/frontend\/(?!portal)[^'"]*)['"]/g,
  )) {
    failures.push(`A1: ${rel}: cross-app import "${match[1]}" — forbidden`);
  }
}

// Backend services import packages only, never each other. A relative import
// that climbs from one service directory into another service directory is
// the violation; intra-service relative imports are fine.
const BACKEND_SERVICES = [
  'gateway',
  'core-service',
  'auth-service',
  'document-service',
];
for (const svc of BACKEND_SERVICES) {
  const svcDir = join(repoRoot, 'apps/backend', svc);
  for (const file of collectSource(svcDir, TS_EXTS)) {
    const rel = relative(repoRoot, file);
    const body = readFileSync(file, 'utf8');
    for (const match of body.matchAll(/from\s+['"](\.[^'"]*)['"]/g)) {
      const resolved = resolve(dirname(file), match[1]);
      const relResolved = relative(join(repoRoot, 'apps/backend'), resolved);
      const targetSvc = relResolved.split('/')[0];
      if (BACKEND_SERVICES.includes(targetSvc) && targetSvc !== svc) {
        failures.push(
          `A1: ${rel}: ${svc} imports from ${targetSvc} (${match[1]}) — backend services import packages only, never each other (service-boundaries §1)`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// A2. Portal page and feature isolation.
//
// - A Feature must not depend on App or Pages.
// - A Feature must not value-import another Feature; type-only contracts are
//   allowed to avoid runtime coupling.
// - A Page must not import another Page. Pages may compose Features and Shared.
// ---------------------------------------------------------------------------

const FEATURES_DIR = join(PORTAL_SRC, 'features');
const PAGES_DIR = join(PORTAL_SRC, 'pages');

function portalImportTarget(file, specifier) {
  let resolved;
  if (specifier.startsWith('@/')) {
    resolved = resolve(PORTAL_SRC, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    resolved = resolve(dirname(file), specifier);
  } else {
    return null;
  }

  const portalRelative = relative(PORTAL_SRC, resolved);
  const repoRelative = relative(repoRoot, resolved);
  return {
    absolutePath: resolved,
    parts: portalRelative.split(/[\\/]/),
    repoParts: repoRelative.split(/[\\/]/),
    outsidePortal:
      portalRelative === '..' ||
      portalRelative.startsWith('../') ||
      portalRelative.startsWith('..\\'),
  };
}

function isTypeOnlyClause(clause) {
  const normalized = clause.trim();
  // "import type from 'x'" binds a default export named "type"; it is not
  // the TypeScript type-only modifier. The modifier always has a binding after it.
  if (/^type\s+\S/.test(normalized)) return true;

  const openBrace = normalized.indexOf('{');
  const closeBrace = normalized.lastIndexOf('}');
  if (openBrace < 0 || closeBrace < openBrace) return false;
  if (normalized.slice(0, openBrace).trim()) return false;

  const specifiers = normalized
    .slice(openBrace + 1, closeBrace)
    .split(',')
    .map((specifier) => specifier.trim())
    .filter(Boolean);
  return (
    specifiers.length > 0 &&
    specifiers.every((specifier) => /^type\s+/.test(specifier))
  );
}

function importStatements(source) {
  const statements = [];
  // A semicolon bounds each import/export declaration. This prevents an
  // unrelated earlier export from consuming a later type-only re-export.
  const declarationPattern =
    /\b(import|export)\s+([^;]*?)\s+from\s+(['"])([^'"]+)\3\s*;?/g;
  for (const match of source.matchAll(declarationPattern)) {
    statements.push({
      clause: match[2],
      specifier: match[4],
      typeOnly: isTypeOnlyClause(match[2]),
    });
  }

  const sideEffectPattern = /\bimport\s*(['"])([^'"]+)\1/g;
  for (const match of source.matchAll(sideEffectPattern)) {
    statements.push({ clause: '', specifier: match[2], typeOnly: false });
  }

  const typeImportRanges = [...source.matchAll(
    /\btype\s+[\w$]+\s*=\s*import\s*\(\s*(['"])([^'"]+)\1\s*\)(?:\s*\.\s*[\w$]+)?/g,
  )].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));

  const dynamicPattern = /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g;
  for (const match of source.matchAll(dynamicPattern)) {
    const start = match.index ?? 0;
    statements.push({
      clause: '',
      specifier: match[2],
      typeOnly: typeImportRanges.some(
        (range) => start >= range.start && start < range.end,
      ),
    });
  }

  return statements;
}

// Portal source may use workspace packages, but it must never reach into a
// sibling application through a relative path. Keep this separate from Portal
// layer checks so relative imports into packages/ remain valid.
for (const file of collectSource(PORTAL_SRC, TS_EXTS)) {
  const rel = relative(repoRoot, file);
  const body = readFileSync(file, 'utf8');
  for (const statement of importStatements(body)) {
    const target = portalImportTarget(file, statement.specifier);
    if (!target?.outsidePortal || target.repoParts[0] !== 'apps') continue;
    failures.push(
      'A1: ' + rel + ': cross-app import "' + statement.specifier + '" — Portal source must not import another app source',
    );
  }
}

for (const file of collectSource(FEATURES_DIR, TS_EXTS)) {
  const rel = relative(repoRoot, file);
  const body = readFileSync(file, 'utf8');
  for (const statement of importStatements(body)) {
    const target = portalImportTarget(file, statement.specifier);
    if (!target) continue;
    const layer = target.parts[0];
    const targetName = target.parts[1];
    if (layer === 'app' || layer === 'pages') {
      failures.push(
        `A2: ${rel}: feature imports "${statement.specifier}" — Features must not depend on App or Pages`,
      );
      continue;
    }
    if (
      layer === 'features' &&
      targetName &&
      targetName !== relative(FEATURES_DIR, file).split(/[\\/]/)[0] &&
      !statement.typeOnly
    ) {
      const sourceFeature = relative(FEATURES_DIR, file).split(/[\\/]/)[0];
      failures.push(
        `A2: ${rel}: feature "${sourceFeature}" value-imports feature "${targetName}" via "${statement.specifier}" — cross-feature value imports are forbidden; compose in App or Page`,
      );
    }
  }
}

for (const file of collectSource(PAGES_DIR, TS_EXTS)) {
  const rel = relative(repoRoot, file);
  const sourcePage = relative(PAGES_DIR, file).split(/[\\/]/)[0];
  const body = readFileSync(file, 'utf8');
  for (const statement of importStatements(body)) {
    const target = portalImportTarget(file, statement.specifier);
    if (!target || target.parts[0] !== 'pages' || !target.parts[1]) continue;
    if (target.parts[1] === sourcePage) continue;
    failures.push(
      `A2: ${rel}: page "${sourcePage}" imports page "${target.parts[1]}" via "${statement.specifier}" — page-to-page imports are forbidden; extract a Feature or Shared capability`,
    );
  }
}

// ---------------------------------------------------------------------------
// A3. Backend cross-module internal imports in core-service.
//
// Source: service-boundaries §5 ("Cross-module imports exist in exactly one
// place"). Only `home` may reach `adoption`/`rescue`, and only through NestJS
// DI (the module import plus the service injection). Anything else is a new
// cross-module path and needs an architecture decision.
// ---------------------------------------------------------------------------

const A3_ALLOWLIST = new Set([
  // home aggregates adoption + rescue reads through NestJS DI. The module
  // half wires AdoptionModule/RescueModule; the service half injects
  // AdoptionService/RescueService. Both halves are one decision.
  'apps/backend/core-service/src/modules/home/home.module.ts|adoption',
  'apps/backend/core-service/src/modules/home/home.module.ts|rescue',
  'apps/backend/core-service/src/modules/home/home.service.ts|adoption',
  'apps/backend/core-service/src/modules/home/home.service.ts|rescue',
]);

const MODULES_DIR = join(repoRoot, 'apps/backend/core-service/src/modules');
if (existsSync(MODULES_DIR)) {
  for (const mod of readdirSync(MODULES_DIR, { withFileTypes: true })) {
    if (!mod.isDirectory()) continue;
    const modName = mod.name;
    const modDir = join(MODULES_DIR, modName);
    for (const file of collectSource(modDir, TS_EXTS)) {
      if (file.endsWith('.test.ts')) continue;
      const rel = relative(repoRoot, file);
      const body = readFileSync(file, 'utf8');
      for (const match of body.matchAll(/from\s+['"](\.\.\/[^'"]*)['"]/g)) {
        const resolved = resolve(dirname(file), match[1]);
        const relResolved = relative(MODULES_DIR, resolved);
        const targetMod = relResolved.split('/')[0];
        if (!targetMod || targetMod === modName || targetMod === '..') continue;
        const key = `${rel}|${targetMod}`;
        if (A3_ALLOWLIST.has(key)) continue;
        failures.push(
          `A3: ${rel}: module "${modName}" imports from module "${targetMod}" (${match[1]}) — only home → adoption/rescue via DI is allowed (service-boundaries §5)`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// A4. Phantom `apps/frontend/admin` references.
//
// Source: frontend-portal.md ("There is no `apps/frontend/admin`") and
// service-boundaries §9 ("apps/frontend/portal is the only frontend app").
// Only code, config, and scripts are scanned — docs that explain admin does
// not exist are not phantom references.
// ---------------------------------------------------------------------------

const A4_SCOPES = [
  join(repoRoot, 'apps'),
  join(repoRoot, 'packages'),
  join(repoRoot, 'scripts'),
  join(repoRoot, 'package.json'),
  join(repoRoot, 'turbo.json'),
  join(repoRoot, 'pnpm-workspace.yaml'),
];

function walkA4(target, out = []) {
  if (!existsSync(target)) return out;
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    const full = join(target, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walkA4(full, out);
    } else if (
      /\.(ts|tsx|mts|cts|js|mjs|cjs|json|yaml|yml)$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

function walkFileA4(target, out = []) {
  if (existsSync(target) && /\.(json|yaml|yml)$/.test(target)) out.push(target);
  return out;
}

const a4Files = [];
for (const scope of A4_SCOPES) {
  if (!existsSync(scope)) continue;
  try {
    readdirSync(scope);
    walkA4(scope, a4Files);
  } catch {
    walkFileA4(scope, a4Files);
  }
}

for (const file of a4Files) {
  const rel = relative(repoRoot, file);
  if (rel === 'scripts/check-architecture.mjs') continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((text, index) => {
    if (!/(apps\/frontend\/admin|frontend\/admin)/.test(text)) return;
    failures.push(
      `A4: ${rel}:${index + 1}: phantom admin reference — apps/frontend/portal is the only frontend app (service-boundaries §9)`,
    );
  });
}

// ---------------------------------------------------------------------------
// A5. Portal Shared is the bottom application layer.
//
// Shared may depend on workspace packages and its own files only. It must not
// import App, Pages or Features, through aliases or relative paths.
// ---------------------------------------------------------------------------

const SHARED_SRC = join(PORTAL_SRC, 'shared');

if (existsSync(SHARED_SRC)) {
  for (const file of collectSource(SHARED_SRC, TS_EXTS)) {
    const rel = relative(repoRoot, file);
    const body = readFileSync(file, 'utf8');
    for (const statement of importStatements(body)) {
      const target = portalImportTarget(file, statement.specifier);
      if (!target || !['app', 'pages', 'features'].includes(target.parts[0])) continue;
      failures.push(
        `A5: ${rel}: shared imports "${statement.specifier}" — Shared must not depend on App, Pages or Features`,
      );
    }
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`fail  ${failure}`);
  process.exit(1);
}

console.log('architecture-check: OK');
