import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadConfig } from './index';

describe('loadConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects a missing or unsupported environment before loading configuration', () => {
    vi.stubEnv('PAWHAVEN_PORTAL_APP_ENV', '');
    expect(() => loadConfig()).toThrow('Invalid or missing environment mode:');

    vi.stubEnv('PAWHAVEN_PORTAL_APP_ENV', 'preview');
    expect(() => loadConfig()).toThrow(
      'Invalid or missing environment mode: preview',
    );
  });

  it('loads and interpolates the selected test environment configuration', () => {
    vi.stubEnv('PAWHAVEN_PORTAL_APP_ENV', 'test');
    vi.stubEnv('PAWHAVEN_PORTAL_VERSION', '1.2.3');
    vi.stubEnv('PAWHAVEN_PORTAL_API_BASE_URL', 'https://api.example.test');
    vi.stubEnv('PAWHAVEN_PORTAL_SENTRY_DSN', '');
    vi.stubEnv('PAWHAVEN_PORTAL_GA_ID', '');
    vi.stubEnv('PAWHAVEN_PORTAL_SERVICE_URL', 'https://user.example.test');
    vi.stubEnv(
      'PAWHAVEN_PORTAL_NOTIFICATION_SERVICE_URL',
      'https://notification.example.test',
    );

    const config = loadConfig();

    expect(config.env).toBe('test');
    expect(config.version).toBe('1.2.3');
    expect(config.api.baseURL).toBe('https://api.example.test');
    expect(config.featureFlags.enableAdoption).toBe(false);
  });
});
