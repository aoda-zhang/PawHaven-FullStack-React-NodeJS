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

  write('packages/shared/package.json', JSON.stringify({ name: '@pawhaven/shared', dependencies: {} }));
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

test('allows App/Page composition through Features and Shared', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts': "import { apiClient } from '@/shared/lib/api-client/apiClient';\n",
        'guide/types.ts': 'export interface Guide {}\n',
      },
      pages: {
        'animals/index.tsx':
          "import { useAuth } from '@/features/auth/auth';\nimport { Button } from '@/shared/components/Button';\n",
      },
      shared: { 'lib/api-client/apiClient.ts': 'export const apiClient = {};\n' },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );
});

test('allows type-only references between Features but rejects value imports', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts': "import type { Guide } from '@/features/guide/types';\nimport { type Guide as GuideModel } from '../guide/types';\n",
        'guide/types.ts': 'export interface Guide {}\n',
      },
    },
    (result) => assert.equal(result.status, 0, result.stderr),
  );

  withFixture(
    {
      features: {
        'auth/auth.ts': "import { useGuide } from '@/features/guide/useGuide';\nimport '../guide/register';\nvoid import('../guide/lazy');\n",
        'guide/useGuide.ts': 'export const useGuide = () => {};\n',
        'guide/register.ts': 'export {};\n',
        'guide/lazy.ts': 'export {};\n',
        'animals/use.ts': "import { useGuide } from '../guide/useGuide';\nvoid import('../guide/lazy');\n",
      },
    },
    (result) => {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /cross-feature value imports are forbidden/);
    },
  );
});

test('rejects Feature dependencies on Pages and App, including type-only imports', () => {
  withFixture(
    {
      features: {
        'auth/auth.ts':
          "import type { PageModel } from '@/pages/profile/types';\nimport '@/pages/profile/sideEffects';\nimport { useGlobal } from '@/app/providers/GlobalProvider';\n",
      },
    },
    (result) => {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Features must not depend on App or Pages/);
    },
  );
});

test('rejects Page-to-Page imports', () => {
  withFixture(
    {
      pages: {
        'animals/index.tsx': "import { Profile } from '@/pages/profile/Profile';\nimport { Profile as OtherProfile } from '../profile/Profile';\n",
        'profile/Profile.tsx': 'export const Profile = () => null;\n',
      },
    },
    (result) => {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /page-to-page imports are forbidden/);
    },
  );
});

test('rejects Shared imports into App, Pages and Features through aliases or relative paths', () => {
  withFixture(
    {
      shared: {
        'utils/fromFeature.ts': "import { useAuth } from '@/features/auth/auth';\n",
        'utils/fromApp.ts': "import { useGlobal } from '../../app/providers/GlobalProvider';\n",
        'utils/fromPage.ts': "import { Profile } from '@/pages/profile/types';\n",
        'utils/dynamic.ts': "void import('../../features/auth/auth');\n",
      },
    },
    (result) => {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Shared must not depend on App, Pages or Features/);
    },
  );
});
