import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);
const SERVICE_ROOT = import.meta.dirname;

/**
 * Derive aliases from tsconfig so the test resolver stays aligned with Rspack.
 */
const buildAliases = () => {
  const { paths = {} } = require(
    resolve(SERVICE_ROOT, 'tsconfig.json'),
  ).compilerOptions;

  return Object.entries(paths).map(([alias, [target]]) => ({
    find: new RegExp('^' + alias.replace(/\\/\\*$/, '') + '(/.*)?$'),
    replacement: resolve(SERVICE_ROOT, target.replace(/\\/\\*$/, '')) + '$1',
  }));
};

export default defineConfig({
  plugins: [swc.vite()],
  resolve: {
    alias: buildAliases(),
  },
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
  },
});
