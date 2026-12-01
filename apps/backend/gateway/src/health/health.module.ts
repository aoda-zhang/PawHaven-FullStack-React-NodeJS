import { Controller, Get, Module } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TerminusModule,
} from '@nestjs/terminus';
import { Public } from '@pawhaven/backend-core/decorators';

const processHealth = async () => ({
  process: { status: 'up' as const },
});

@Public()
@Controller('health')
class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([processHealth]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    // The gateway is independently useful even when a downstream service is
    // unavailable. Readiness must not cascade downstream outages.
    return this.health.check([processHealth]);
  }
}

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}
