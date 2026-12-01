import { Controller, Get, Inject } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  type HealthIndicatorFunction,
} from '@nestjs/terminus';

import { Public, SkipRateLimit } from '../../common/decorators/index.js';
import { HEALTH_READINESS_CHECKS } from './health.constants.js';

const processHealth = async () => ({
  process: { status: 'up' as const },
});

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    @Inject(HEALTH_READINESS_CHECKS)
    private readonly readinessChecks: HealthIndicatorFunction[],
  ) {}

  @Get('live')
  @HealthCheck()
  @SkipRateLimit()
  live() {
    // Liveness must not depend on external services such as MongoDB.
    return this.health.check([processHealth]);
  }

  @Get('ready')
  @HealthCheck()
  @SkipRateLimit()
  ready() {
    return this.health.check([processHealth, ...this.readinessChecks]);
  }
}
