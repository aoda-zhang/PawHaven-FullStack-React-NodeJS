#!/usr/bin/env node
/**
 * Merges the per-package lcov reports into a single report at the repository root so the Sonar
 * scanner can read one `sonar.javascript.lcov.reportPaths` entry.
 *
 * Every `SF:` value is rewritten as a repository-relative path; both absolute paths and paths
 * relative to the package root are accepted. Missing reports fail the run by name so CI points at
 * the package whose coverage command did not produce output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

const PACKAGES = [
  'packages/shared',
  'packages/backend-core',
  'packages/frontend-core',
  'packages/ui',
  'apps/frontend/portal',
  'apps/backend/auth-service',
  'apps/backend/core-service',
  'apps/backend/gateway',
  'apps/backend/document-service',
];

const OUTPUT = path.join(repoRoot, 'coverage/lcov.info');

const toRepoRelative = (packageDir, sourceFile) => {
  const normalized = sourceFile.replace(/\\/g, '/');
  const absolute = path.isAbsolute(normalized)
    ? normalized
    : path.join(repoRoot, packageDir, normalized);
  const relative = path.relative(repoRoot, absolute).replace(/\\/g, '/');

  if (relative.startsWith('..')) {
    throw new Error(
      `lcov source outside the repository: ${sourceFile} (${packageDir})`,
    );
  }

  return relative;
};

const missing = PACKAGES.filter(
  (packageDir) =>
    !fs.existsSync(path.join(repoRoot, packageDir, 'coverage/lcov.info')),
);

if (missing.length > 0) {
  console.error(
    `merge-lcov: missing coverage/lcov.info for ${missing.join(', ')}. Run each package's test:cov first.`,
  );
  process.exit(1);
}

const lines = [];

for (const packageDir of PACKAGES) {
  const report = fs.readFileSync(
    path.join(repoRoot, packageDir, 'coverage/lcov.info'),
    'utf8',
  );

  for (const line of report.split('\n')) {
    if (line.startsWith('SF:')) {
      lines.push(`SF:${toRepoRelative(packageDir, line.slice(3).trim())}`);
    } else if (line.length > 0) {
      lines.push(line);
    }
  }
}

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${lines.join('\n')}\n`);

const sources = lines.filter((line) => line.startsWith('SF:')).length;
console.log(
  `merge-lcov: wrote ${path.relative(repoRoot, OUTPUT)} with ${sources} source file(s) from ${PACKAGES.length} package(s)`,
);
