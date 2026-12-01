import { DynamicModule, Module, Type } from '@nestjs/common';
import { HealthIndicatorFunction, TerminusModule } from '@nestjs/terminus';

import { HEALTH_READINESS_CHECKS } from './health.constants.js';
import { HealthController } from './health.controller.js';
import type { HealthReadinessCheck } from './health.interfaces.js';

export interface HealthModuleOptions {
  /** Service-specific checks that determine whether this service can accept traffic. */
  readinessChecks?: Type<HealthReadinessCheck>[];
}

@Module({})
export class HealthModule {
  static register(options: HealthModuleOptions = {}): DynamicModule {
    const readinessChecks = options.readinessChecks ?? [];

    return {
      module: HealthModule,
      imports: [TerminusModule],
      controllers: [HealthController],
      providers: [
        ...readinessChecks,
        {
          provide: HEALTH_READINESS_CHECKS,
          useFactory: (...checks: HealthReadinessCheck[]): HealthIndicatorFunction[] =>
            checks.map((check) => check.getCheck()),
          inject: readinessChecks,
        },
      ],
    };
  }
}
