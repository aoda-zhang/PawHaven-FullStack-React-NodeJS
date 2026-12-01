import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HealthModule } from '@pawhaven/backend-core/health';
import { afterEach, describe, expect, it } from 'vitest';

describe('gateway health endpoints', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves liveness and readiness without authentication', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule.register()],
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
