import { describe, expect, it } from 'vitest';

import { ConfigSchema } from './config.schema';

const validConfig = {
  env: 'test',
  version: '1.0.0',
  featureFlags: {
    enableBetaFeature: false,
    enableMaintenance: false,
    enableAdoption: false,
  },
  api: {
    baseURL: 'https://api.example.test',
    timeout: 20_000,
  },
  query: {
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
    gcTime: 60_000,
  },
};

describe('ConfigSchema', () => {
  it('accepts a complete runtime configuration', () => {
    expect(ConfigSchema.parse(validConfig)).toEqual(validConfig);
  });

  it('rejects unsupported environments, incomplete feature flags and short API timeouts', () => {
    expect(() =>
      ConfigSchema.parse({ ...validConfig, env: 'preview' }),
    ).toThrow();
    expect(() =>
      ConfigSchema.parse({
        ...validConfig,
        featureFlags: { enableAdoption: true },
      }),
    ).toThrow();
    expect(() =>
      ConfigSchema.parse({
        ...validConfig,
        api: { ...validConfig.api, timeout: 99 },
      }),
    ).toThrow();
  });
});
