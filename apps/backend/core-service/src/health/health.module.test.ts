import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { InternalJwtGuard } from '@pawhaven/backend-core';
import { databaseEngines } from '@pawhaven/backend-core/constants';
import { HealthModule } from '@pawhaven/backend-core/health';
import { afterEach, describe, expect, it, vi } from 'vitest';

const prismaToken = 'Symbol(PRISMA_CLIENT):mongodb';

function createHealthTestModule(prisma: {
  $runCommandRaw: ReturnType<typeof vi.fn>;
}) {
  return Test.createTestingModule({
    imports: [
      {
        module: class MockPrismaModule {},
        global: true,
        providers: [{ provide: prismaToken, useValue: prisma }],
        exports: [prismaToken],
      },
      HealthModule.register({
        prisma: { databaseEngine: databaseEngines.mongodb },
      }),
    ],
    providers: [
      { provide: APP_GUARD, useClass: InternalJwtGuard },
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) =>
            key === 'internalJwt.publicKeys'
              ? { 'internal-v1': 'test-public-key' }
              : undefined,
          getOrThrow: (key: string) =>
            ({
              'internalJwt.audience': 'test-service',
              'internalJwt.ttlSeconds': 45,
              'internalJwt.clockSkewSeconds': 30,
            } as Record<string, string | number>)[key],
        },
      },
    ],
  }).compile();
}

describe('core-service health endpoints', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves liveness and MongoDB readiness without authentication', async () => {
    const moduleRef = await createHealthTestModule({
      $runCommandRaw: vi.fn().mockResolvedValue({ ok: 1 }),
    });

    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const baseUrl = await app.getUrl();

    const live = await fetch(`${baseUrl}/health/live`);
    expect(live.status).toBe(200);

    const ready = await fetch(`${baseUrl}/health/ready`);
    expect(ready.status).toBe(200);
    expect(await ready.json()).toMatchObject({
      status: 'ok',
      details: { mongodb: { status: 'up' } },
    });
  });

  it('returns a sanitized 503 when MongoDB is unreachable', async () => {
    const moduleRef = await createHealthTestModule({
      $runCommandRaw: vi
        .fn()
        .mockRejectedValue(new Error('mongodb://user:password@host')),
    });

    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const response = await fetch(`${await app.getUrl()}/health/ready`);
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toContain('mongodb');
    expect(body).not.toContain('password');
    expect(body).not.toContain('mongodb://');
  });
});
