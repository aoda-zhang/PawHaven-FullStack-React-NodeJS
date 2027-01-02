#!/usr/bin/env node
/**
 * Merge package LCOV reports into one repository-root report for SonarQube.
 *
 * Vitest/V8 can emit LCOV records for generated or copied assets (for example,
 * fonts copied into an ignored source directory during the document-service
 * prebuild). Sonar's JavaScript/TypeScript coverage importer only accepts
 * source files, so retain existing JavaScript/TypeScript source records and
 * discard non-code or missing paths before publishing the merged report.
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
  'apps/backend/document-service',
];

const SOURCE_EXTENSIONS = new Set([
  '.cjs',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.mts',
  '.ts',
  '.tsx',
]);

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

const includedRecords = [];
const skippedNonSource = [];
const skippedMissing = [];

const appendRecord = (packageDir, recordLines) => {
  if (recordLines.length === 0) return;

  const sourceLineIndex = recordLines.findIndex((line) =>
    line.startsWith('SF:'),
  );

  if (sourceLineIndex === -1) {
    throw new Error(
      `lcov record in ${packageDir} is missing its SF source-file entry`,
    );
  }

  const sourceFile = recordLines[sourceLineIndex].slice(3).trim();
  const relativePath = toRepoRelative(packageDir, sourceFile);
  const extension = path.extname(relativePath).toLowerCase();

  if (!SOURCE_EXTENSIONS.has(extension)) {
    skippedNonSource.push(relativePath);
    return;
  }

  if (!fs.existsSync(path.join(repoRoot, relativePath))) {
    skippedMissing.push(relativePath);
    return;
  }

  recordLines[sourceLineIndex] = `SF:${relativePath}`;
  includedRecords.push(recordLines);
};

for (const packageDir of PACKAGES) {
  const report = fs.readFileSync(
    path.join(repoRoot, packageDir, 'coverage/lcov.info'),
    'utf8',
  );

  let recordLines = [];

  for (const line of report.split(/\r?\n/)) {
    if (line.length > 0) recordLines.push(line);

    if (line === 'end_of_record') {
      appendRecord(packageDir, recordLines);
      recordLines = [];
    }
  }

  if (recordLines.length > 0) {
    throw new Error(
      `unterminated LCOV record in ${packageDir}/coverage/lcov.info`,
    );
  }
}

const outputLines = includedRecords.flat();
fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${outputLines.join('\n')}\n`);

console.log(
  `merge-lcov: wrote ${path.relative(repoRoot, OUTPUT)} with ${includedRecords.length} source file(s) from ${PACKAGES.length} package(s)`,
);

if (skippedNonSource.length > 0) {
  console.log(
    `merge-lcov: skipped ${skippedNonSource.length} non-source coverage record(s): ${skippedNonSource.join(', ')}`,
  );
}

if (skippedMissing.length > 0) {
  console.warn(
    `merge-lcov: skipped ${skippedMissing.length} missing source file(s): ${skippedMissing.join(', ')}`,
  );
}
