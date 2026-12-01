import { describe, expect, it } from 'vitest';

import { GatewayThrottleGuard } from './gatewayThrottle.guard.js';

describe('GatewayThrottleGuard health routes', () => {
  it.each(['/api/health/ready', '/api/health/ready/'])(
    'does not rate-limit readiness probes at %s',
    (path) => {
      const configService = {
        getOrThrow: () => ({
          ttlMs: 60_000,
          limit: 1,
          authTtlMs: 60_000,
          authLimit: 1,
        }),
      };
      const guard = new GatewayThrottleGuard(configService as never);
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            path,
            ip: '127.0.0.1',
            socket: { remoteAddress: '127.0.0.1' },
          }),
        }),
      } as never;

      for (let index = 0; index < 10; index += 1) {
        expect(guard.canActivate(context)).toBe(true);
      }
    },
  );
});
