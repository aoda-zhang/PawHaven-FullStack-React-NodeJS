import { DynamicModule, Module } from '@nestjs/common';
import type { Provider } from '@nestjs/common';
import {
  PrismaHealthIndicator,
  TerminusModule,
} from '@nestjs/terminus';
import type { HealthIndicatorFunction } from '@nestjs/terminus';

import type { DatabaseEngine } from '../../common/constants/database.js';
import { getPrismaInjectionToken } from '../prisma/getPrismaInjectionToken.js';
import { HEALTH_READINESS_CHECKS } from './health.constants.js';
import { HealthController } from './health.controller.js';

export interface HealthModuleOptions {
  /** Check the Prisma client registered by the shared PrismaModule. */
  prisma?: {
    databaseEngine: DatabaseEngine;
    indicatorName?: string;
  };
}

const createReadinessProvider = (
  prisma: HealthModuleOptions['prisma'],
): Provider => {
  if (!prisma) {
    return {
      provide: HEALTH_READINESS_CHECKS,
      useValue: [],
    };
  }

  return {
    provide: HEALTH_READINESS_CHECKS,
    useFactory: (
      indicator: PrismaHealthIndicator,
      client: Parameters<PrismaHealthIndicator['pingCheck']>[1],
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
  };
};

@Module({})
export class HealthModule {
  static register({ prisma }: HealthModuleOptions = {}): DynamicModule {
    return {
      module: HealthModule,
      imports: [TerminusModule],
      controllers: [HealthController],
      providers: [createReadinessProvider(prisma)],
    };
  }
}
