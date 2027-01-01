import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const checker = fileURLToPath(new URL('./check-architecture.mjs', import.meta.url));

const createFixture = ({ features = {}, pages = {}, shared = {} } = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'pawhaven-architecture-'));
  const write = (path, content) => {
    const absolute = join(root, path);
    mkdirSync(join(absolute, '..'), { recursive: true });
    writeFileSync(absolute, content);
  };

  write(
    'packages/shared/package.json',
    JSON.stringify({ name: '@pawhaven/shared', dependencies: {} }),
  );
  for (const [path, content] of Object.entries(features)) {
    write(`apps/frontend/portal/src/features/${path}`, content);
  }
  for (const [path, content] of Object.entries(pages)) {
    write(`apps/frontend/portal/src/pages/${path}`, content);
  }
  for (const [path, content] of Object.entries(shared)) {
    write(`apps/frontend/portal/src/shared/${path}`, content);
  }
  return root;
};

const runCheck = (root) =>
  spawnSync(process.execPath, [checker], {
    encoding: 'utf8',
    env: { ...process.env, PAWHAVEN_REPO_ROOT: root },
  });

const withFixture = (fixture, assertion) => {
  const root = createFixture(fixture);
  try {
    assertion(runCheck(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const assertFailures = (result, expectedFragments) => {
  assert.notEqual(result.status, 0, result.stdout);
  for (const fragment of expectedFragments) {
    assert.ok(
      result.stderr.includes(fragment),
      `Expected diagnostic containing "${fragment}". Actual output:\n${result.stderr}`,
    );
  }
};

test('allows App/Page composition through Features and Shared', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts':
          "import { apiClient } from '@/shared/lib/api-client/apiClient';\n",
        'guide/types.ts': 'export interface Guide {}\n',
      },
      pages: {
        'animals/index.tsx':
          "import { useAuth } from '@/features/auth/auth';\nimport { Button } from '@/shared/components/Button';\n",
      },
      shared: {
        'lib/api-client/apiClient.ts':
          "import { helper } from './helper';\nexport const apiClient = helper;\n",
        'lib/api-client/helper.ts': 'export const helper = {};\n',
      },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );
});

test('allows type-only imports, type-only re-exports and import type expressions between Features', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts': [
          "import type { Guide } from '@/features/guide/types';",
          "import { type Guide as GuideModel } from '../guide/types';",
          "export const local = 1;",
          "export type { Guide as GuideContract } from '../guide/types';",
          "type GuideAlias = import('../guide/types').Guide;",
        ].join('\n'),
        'guide/types.ts': 'export interface Guide {}\n',
      },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );
});

test('rejects Feature value imports through aliases, side effects and dynamic imports independently', () => {
  withFixture(
    {
      features: {
        'auth/value.ts': "import { useGuide } from '@/features/guide/useGuide';\n",
        'auth/side-effect.ts': "import '../guide/register';\n",
        'auth/dynamic.ts': "void import('../guide/lazy');\n",
        'guide/useGuide.ts': 'export const useGuide = () => {};\n',
        'guide/register.ts': 'export {};\n',
        'guide/lazy.ts': 'export {};\n',
      },
    },
    (result) =>
      assertFailures(result, [
        'features/guide/useGuide',
        '../guide/register',
        '../guide/lazy',
      ]),
  );
});

test('treats a default binding named type as a value import', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts': "import type from '../guide/defaultType';\n",
        'guide/defaultType.ts': 'export default {};\n',
      },
    },
    (result) =>
      assertFailures(result, [
        'cross-feature value imports are forbidden',
        '../guide/defaultType',
      ]),
  );
});

test('rejects Feature dependencies on Pages and App, including type-only imports', () => {
  withFixture(
    {
      features: {
        'auth/page-type.ts':
          "import type { PageModel } from '@/pages/profile/types';\n",
        'auth/page-side-effect.ts': "import '@/pages/profile/sideEffects';\n",
        'auth/app-value.ts':
          "import { useGlobal } from '@/app/providers/GlobalProvider';\n",
      },
    },
    (result) =>
      assertFailures(result, [
        '@/pages/profile/types',
        '@/pages/profile/sideEffects',
        '@/app/providers/GlobalProvider',
      ]),
  );
});

test('rejects Page-to-Page imports through aliases and relative paths', () => {
  withFixture(
    {
      pages: {
        'animals/alias.tsx':
          "import { Profile } from '@/pages/profile/Profile';\n",
        'animals/relative.tsx':
          "import { Profile } from '../profile/Profile';\n",
        'profile/Profile.tsx': 'export const Profile = () => null;\n',
      },
    },
    (result) =>
      assertFailures(result, [
        '@/pages/profile/Profile',
        '../profile/Profile',
      ]),
  );
});

test('rejects Shared imports into App, Pages and Features independently', () => {
  withFixture(
    {
      shared: {
        'utils/fromFeature.ts':
          "import { useAuth } from '@/features/auth/auth';\n",
        'utils/fromApp.ts':
          "import { useGlobal } from '../../app/providers/GlobalProvider';\n",
        'utils/fromPage.ts':
          "import { Profile } from '@/pages/profile/types';\n",
        'utils/dynamic.ts': "void import('../../features/auth/auth');\n",
      },
    },
    (result) =>
      assertFailures(result, [
        '@/features/auth/auth',
        '../../app/providers/GlobalProvider',
        '@/pages/profile/types',
        '../../features/auth/auth',
      ]),
  );
});

test('normalizes alias paths before checking Feature ownership', () => {
  withFixture(
    {
      features: {
        'auth/value.ts':
          "import { useGuide } from '@/shared/../features/guide/useGuide';\n",
        'auth/local.ts': 'export const local = true;\n',
        'auth/same-feature.ts':
          "import { local } from '@/features/./auth/local';\nexport { local };\n",
        'guide/useGuide.ts': 'export const useGuide = () => {};\n',
      },
    },
    (result) =>
      assertFailures(result, [
        'cross-feature value imports are forbidden',
        '@/shared/../features/guide/useGuide',
      ]),
  );

  withFixture(
    {
      features: {
        'auth/local.ts': 'export const local = true;\n',
        'auth/same-feature.ts':
          "import { local } from '@/features/./auth/local';\nexport { local };\n",
      },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );
});

test('rejects Portal relative imports into another app but allows workspace packages', () => {
  withFixture(
    {
      shared: {
        'fromBackend.ts':
          "import { value } from '../../../../backend/core-service/src/constant';\n",
      },
    },
    (result) =>
      assertFailures(result, [
        'Portal source must not import another app source',
        '../../../../backend/core-service/src/constant',
      ]),
  );

  withFixture(
    {
      shared: {
        'fromPackage.ts':
          "import { value } from '../../../../../packages/shared/src/constant';\n",
        'local.ts': "import { helper } from './helper';\n",
        'helper.ts': 'export const helper = true;\n',
      },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );
});
