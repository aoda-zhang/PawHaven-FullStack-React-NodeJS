import { Injectable } from '@nestjs/common';
import {
  PrismaHealthIndicator,
  type HealthIndicatorFunction,
} from '@nestjs/terminus';
import { InjectPrisma } from '@pawhaven/backend-core';
import { microServiceNames } from '@pawhaven/backend-core/constants';

type MongoPrismaClient = {
  $runCommandRaw(command: { [key: string]: number }): Promise<unknown>;
};

@Injectable()
export class PrismaReadinessCheck {
  constructor(
    private readonly prismaHealth: PrismaHealthIndicator,
    @InjectPrisma(microServiceNames.CORE)
    private readonly prisma: MongoPrismaClient,
  ) {}

  getCheck(): HealthIndicatorFunction {
    return () => this.prismaHealth.pingCheck('mongodb', this.prisma);
  }
}
