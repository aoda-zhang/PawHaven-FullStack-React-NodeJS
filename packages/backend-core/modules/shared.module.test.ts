import type { DynamicModule } from '@nestjs/common';
import { PrismaHealthIndicator } from '@nestjs/terminus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { databaseEngines } from '../common/constants/database.js';
import { HEALTH_READINESS_CHECKS } from './health/health.constants.js';
import { HealthModule } from './health/health.module.js';
import { getPrismaInjectionToken } from './prisma/getPrismaInjectionToken.js';
import { SharedModuleFeatures } from './SharedModule.type.js';
import { SharedModule } from './shared.module.js';

const getHealthModule = (sharedModule: DynamicModule): DynamicModule => {
  const healthModule = sharedModule.imports?.find(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      'module' in item &&
      item.module === HealthModule,
  );

  expect(healthModule).toBeDefined();
  return healthModule as DynamicModule;
};

const getReadinessProvider = (healthModule: DynamicModule) => {
  const provider = healthModule.providers?.find(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      'provide' in item &&
      item.provide === HEALTH_READINESS_CHECKS,
  );

  expect(provider).toBeDefined();
  return provider as {
    useValue?: unknown;
    inject?: unknown[];
  };
};

describe('SharedModule health registration', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'uat');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('registers process-only health checks when Prisma is not configured', () => {
    const sharedModule = SharedModule.forRoot({
      serviceRoot: '/services/gateway',
      serviceName: 'gateway',
      configSources: { uat: { internalJwt: { enabled: false } } },
    });
    const provider = getReadinessProvider(getHealthModule(sharedModule));

    expect(provider.useValue).toEqual([]);
  });

  it('uses the shared Prisma provider token when Prisma is configured', () => {
    const sharedModule = SharedModule.forRoot({
      serviceRoot: '/services/core',
      serviceName: 'core-service',
      configSources: { uat: { internalJwt: { enabled: false } } },
      modules: [
        {
          module: SharedModuleFeatures.PrismaModule,
          options: {
            databaseEngine: databaseEngines.mongodb,
            Client: class PrismaClient {},
          },
        },
      ],
    });
    const provider = getReadinessProvider(getHealthModule(sharedModule));

    expect(provider.inject).toEqual([
      PrismaHealthIndicator,
      getPrismaInjectionToken(databaseEngines.mongodb),
    ]);
  });
});
