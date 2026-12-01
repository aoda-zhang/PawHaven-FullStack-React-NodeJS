import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { InternalJwtGuard } from '@pawhaven/backend-core';
import { HealthModule } from '@pawhaven/backend-core/health';
import { afterEach, describe, expect, it } from 'vitest';

describe('document-service health endpoints', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves liveness and readiness without authentication', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule.register()],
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
              }),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    const baseUrl = await app.getUrl();

    for (const endpoint of ['live', 'ready']) {
      const response = await fetch(`${baseUrl}/health/${endpoint}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        status: 'ok',
        details: { process: { status: 'up' } },
      });
    }
  });
});
