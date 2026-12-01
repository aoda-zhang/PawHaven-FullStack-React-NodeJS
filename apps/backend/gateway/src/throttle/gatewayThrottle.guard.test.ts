import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';

import { SkipRateLimit } from '@pawhaven/backend-core/decorators';

import { GatewayThrottleGuard } from './gatewayThrottle.guard.js';

class ProbeController {
  @SkipRateLimit()
  ready() {}
}

describe('GatewayThrottleGuard', () => {
  const createGuard = () => {
    const configService = {
      getOrThrow: () => ({
        ttlMs: 60_000,
        limit: 1,
        authTtlMs: 60_000,
        authLimit: 1,
      }),
    };
    return new GatewayThrottleGuard(configService as never, new Reflector());
  };

  const createContext = (path: string, handler: () => void = () => {}) =>
    ({
      getHandler: () => handler,
      getClass: () => ProbeController,
      switchToHttp: () => ({
        getRequest: () => ({
          path,
          ip: '127.0.0.1',
          socket: { remoteAddress: '127.0.0.1' },
        }),
      }),
    }) as never;

  it('skips rate limiting for routes marked with SkipRateLimit', () => {
    const guard = createGuard();
    const context = createContext('/api/health/ready', ProbeController.prototype.ready);

    for (let index = 0; index < 10; index += 1) {
      expect(guard.canActivate(context)).toBe(true);
    }
  });

  it('continues to rate-limit routes without the metadata', () => {
    const guard = createGuard();
    const context = createContext('/api/animals');

    expect(guard.canActivate(context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow('Too Many Requests');
  });
});
