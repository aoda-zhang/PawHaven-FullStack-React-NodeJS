import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import { HealthModule } from './health.module.js';

describe('HealthController', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('reports process health for liveness and readiness without Prisma', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule.register()],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.init();

    const expected = {
      status: 'ok',
      info: { process: { status: 'up' } },
      error: {},
      details: { process: { status: 'up' } },
    };

    const live = await request(app.getHttpServer()).get('/health/live');
    const ready = await request(app.getHttpServer()).get('/health/ready');

    expect(live.status).toBe(200);
    expect(live.body).toEqual(expected);
    expect(ready.status).toBe(200);
    expect(ready.body).toEqual(expected);
  });
});
