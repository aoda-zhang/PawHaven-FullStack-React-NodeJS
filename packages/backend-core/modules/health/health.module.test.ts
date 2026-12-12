import { Global, Module, ServiceUnavailableException } from '@nestjs/common';
import {
  HealthCheckService,
  type HealthIndicatorFunction,
} from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { databaseEngines } from '../../common/constants/database.js';
import { getPrismaInjectionToken } from '../prisma/getPrismaInjectionToken.js';
import { HEALTH_READINESS_CHECKS } from './health.constants.js';
import { HealthModule } from './health.module.js';

const prismaClient = {
  $runCommandRaw: vi.fn(),
};

@Global()
@Module({
  providers: [
    {
      provide: getPrismaInjectionToken(databaseEngines.mongodb),
      useValue: prismaClient,
    },
  ],
  exports: [getPrismaInjectionToken(databaseEngines.mongodb)],
})
class PrismaTestModule {}

describe('HealthModule', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('does not expose Prisma connection details when readiness fails', async () => {
    const connectionError = new Error(
      'mongodb://user:secret@database.internal:27017/pawhaven',
    );
    prismaClient.$runCommandRaw.mockRejectedValueOnce(connectionError);

    const moduleRef = await Test.createTestingModule({
      imports: [
        PrismaTestModule,
        HealthModule.register({
          prisma: { databaseEngine: databaseEngines.mongodb },
        }),
      ],
    }).compile();

    try {
      const checks = moduleRef.get<HealthIndicatorFunction[]>(
        HEALTH_READINESS_CHECKS,
        { strict: false },
      );
      const health = moduleRef.get(HealthCheckService);
      let exception: unknown;

      try {
        await health.check(checks);
      } catch (error) {
        exception = error;
      }

      expect(exception).toBeInstanceOf(ServiceUnavailableException);
      const response = (exception as ServiceUnavailableException).getResponse();
      expect(response).toMatchObject({
        status: 'error',
        error: {
          mongodb: { status: 'down', message: 'unhealthy' },
        },
        details: {
          mongodb: { status: 'down', message: 'unhealthy' },
        },
      });
      expect(JSON.stringify(response)).not.toContain('mongodb://');
      expect(JSON.stringify(response)).not.toContain('secret');
    } finally {
      await moduleRef.close();
    }
  });
});
