import { join } from 'path';

import { AuthModule } from '@modules/auth/auth.module.js';
import { Module } from '@nestjs/common';
import {
  collectServiceConfigSources,
  SharedModule,
  SharedModuleFeatures,
} from '@pawhaven/backend-core';
import {
  databaseEngines,
  microServiceNames,
} from '@pawhaven/backend-core/constants';
import { HealthModule } from '@pawhaven/backend-core/health';
import { PrismaClient } from '@prismaClient/index.js';

import { authServiceConfigSchema } from './config/Config.schema.js';

const configContext = import.meta.webpackContext('./config', {
  recursive: true,
  regExp: /\\/env\\/index\\.json$/,
});

@Module({
  imports: [
    SharedModule.forRoot({
      serviceRoot: join(import.meta.dirname, '..'),
      serviceName: microServiceNames.AUTH,
      configSources: collectServiceConfigSources(configContext),
      configSchema: authServiceConfigSchema,
      modules: [
        {
          module: SharedModuleFeatures.PrismaModule,
          options: {
            databaseEngine: databaseEngines.mongodb,
            Client: PrismaClient,
          },
        },
        {
          module: SharedModuleFeatures.SwaggerModule,
        },
      ],
    }),
    HealthModule.register({
      prisma: { databaseEngine: databaseEngines.mongodb },
    }),
    AuthModule,
  ],
})
export class AppModule {}
