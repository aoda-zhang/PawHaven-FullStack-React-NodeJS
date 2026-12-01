import { DynamicModule, Module } from '@nestjs/common';
import {
  PrismaHealthIndicator,
  TerminusModule,
} from '@nestjs/terminus';
import type { HealthIndicatorFunction } from '@nestjs/terminus';

import type { DatabaseEngine } from '../../common/constants/database.js';
import { getPrismaInjectionToken } from '../prisma/getPrismaInjectionToken.js';
import { HEALTH_READINESS_CHECKS } from './health.constants.js';
import { HealthController } from './health.controller.js';

type MongoPrismaClient = {
  $runCommandRaw(command: { [key: string]: number }): Promise<unknown>;
};

export interface HealthModuleOptions {
  /** Check the Prisma client registered by the shared PrismaModule. */
  prisma?: {
    databaseEngine: DatabaseEngine;
    indicatorName?: string;
  };
}

@Module({})
export class HealthModule {
  static register(options: HealthModuleOptions = {}): DynamicModule {
    const prisma = options.prisma;

    return {
      module: HealthModule,
      imports: [TerminusModule],
      controllers: [HealthController],
      providers: [
        prisma
          ? {
              provide: HEALTH_READINESS_CHECKS,
              useFactory: (
                indicator: PrismaHealthIndicator,
                client: MongoPrismaClient,
              ): HealthIndicatorFunction[] => [
                () =>
                  indicator
                    .pingCheck(prisma.indicatorName ?? prisma.databaseEngine, client)
                    .withFailureData({ message: 'unhealthy' }),
              ],
              inject: [
                PrismaHealthIndicator,
                getPrismaInjectionToken(prisma.databaseEngine),
              ],
            }
          : {
              provide: HEALTH_READINESS_CHECKS,
              useValue: [],
            },
      ],
    };
  }
}
