import { Controller, Get, Module } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  PrismaHealthIndicator,
  TerminusModule,
} from '@nestjs/terminus';
import { InjectPrisma } from '@pawhaven/backend-core';
import { microServiceNames } from '@pawhaven/backend-core/constants';
import { Public } from '@pawhaven/backend-core/decorators';

type MongoCommand = { [Key in string]?: number };

interface MongoPrismaClient {
  $runCommandRaw(command: MongoCommand): Promise<unknown>;
}

const processHealth = async () => ({
  process: { status: 'up' as const },
});

@Public()
@Controller('health')
class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    @InjectPrisma(microServiceNames.CORE)
    private readonly prisma: MongoPrismaClient,
  ) {}

  @Get('live')
  @HealthCheck()
  live() {
    // Liveness is intentionally independent of MongoDB.
    return this.health.check([processHealth]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.prismaHealth.pingCheck('mongodb', this.prisma),
    ]);
  }
}

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}
