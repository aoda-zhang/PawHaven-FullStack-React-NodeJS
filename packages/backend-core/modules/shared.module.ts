import {
  DynamicModule,
  Global,
  Module,
  Provider,
  StandardSchemaValidationPipe,
  Type,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';

import { MiddlewareModule } from '../infrastructure/middleware/index.module.js';

import { InternalJwtModule } from './internal-jwt/internalJwt.module.js';
import { HttpSuccessInterceptor } from './http-client/httpInterceptor.js';
import { HttpExceptionFilter } from './http-client/httpExceptionFilter.js';
import { SwaggerModule } from './swagger/swagger.module.js';
import { ConfigsModule } from './config/configs.module.js';
import type { ServiceConfigSchema } from './config/configSchema.js';
import type { ServiceConfigSource } from './config/serviceConfig.js';
import { HttpClientModule } from './http-client/httpClient.module.js';
import { PrismaModule, type PrismaModuleOptions } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { SharedModuleFeatures, SharedModuleItem } from './SharedModule.type.js';

interface SharedModuleForRootOptions {
  serviceRoot: string;
  serviceName: string;
  configSources?: ServiceConfigSource;
  configSchema?: ServiceConfigSchema;
  modules?: SharedModuleItem[];
}

@Global()
@Module({})
export class SharedModule {
  static forRoot(options: SharedModuleForRootOptions): DynamicModule {
    const {
      serviceRoot,
      serviceName,
      modules = [],
      configSources,
      configSchema,
    } = options;

    const prismaOptions = modules.find(
      (item): item is Extract<SharedModuleItem, { module: typeof SharedModuleFeatures.PrismaModule }> =>
        item.module === SharedModuleFeatures.PrismaModule,
    )?.options;

    const defaultModules = this.getDefaultModules({
      serviceRoot,
      serviceName,
      configSources,
      configSchema,
      prismaOptions,
    });
    const optionalModules = this.loadOptionalModules(modules);

    return {
      module: SharedModule,
      imports: [...defaultModules, ...optionalModules],
      exports: [...defaultModules, ...optionalModules],
      providers: this.getSharedProviders(),
    };
  }

  private static getDefaultModules(options: {
    serviceRoot: string;
    serviceName: string;
    configSources?: ServiceConfigSource;
    configSchema?: ServiceConfigSchema;
    prismaOptions?: PrismaModuleOptions;
  }): Array<Type<any> | DynamicModule> {
    const {
      serviceRoot,
      serviceName,
      configSources,
      configSchema,
      prismaOptions,
    } = options;

    return [
      ConfigsModule.forRoot({
        serviceRoot,
        serviceName,
        configSources,
        configSchema,
      }),
      HttpClientModule,
      InternalJwtModule.forRoot(serviceName, configSources),
      HealthModule.register({
        prisma: prismaOptions
          ? { databaseEngine: prismaOptions.databaseEngine }
          : undefined,
      }),
    ];
  }

  private static loadOptionalModules(
    items: SharedModuleItem[],
  ): Array<Type<any> | DynamicModule> {
    return items.map((item) => {
      switch (item.module) {
        case SharedModuleFeatures.PrismaModule:
          return PrismaModule.forRoot(item.options);
        case SharedModuleFeatures.SwaggerModule:
          return SwaggerModule;
        case SharedModuleFeatures.MonitoringModule:
          return MiddlewareModule;
        default: {
          const _exhaustiveCheck: never = item;
          throw new Error(
            `Unknown shared module: ${JSON.stringify(_exhaustiveCheck)}`,
          );
        }
      }
    });
  }

  private static getSharedProviders(): Provider[] {
    return [
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: APP_INTERCEPTOR, useClass: HttpSuccessInterceptor },
      { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    ];
  }
}
