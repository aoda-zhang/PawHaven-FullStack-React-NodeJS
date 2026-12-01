import { join } from 'path';

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  collectServiceConfigSources,
  SharedModule,
} from '@pawhaven/backend-core';
import { microServiceNames } from '@pawhaven/backend-core/constants';
import { MiddlewareModule } from '@pawhaven/backend-core/middlewares';

import { gatewayConfigSchema } from './config/Config.schema.js';
import { ProxyModule } from './proxy/proxy.module.js';

const configContext = import.meta.webpackContext('./config', {
  recursive: true,
  regExp: /\/env\/index\.json$/,
});

@Module({
  imports: [
    SharedModule.forRoot({
      serviceRoot: join(import.meta.dirname, '..'),
      serviceName: microServiceNames.GATEWAY,
      configSources: collectServiceConfigSources(configContext),
      configSchema: gatewayConfigSchema,
      modules: [],
    }),
    MiddlewareModule,
    ProxyModule,
  ],
  providers: [],
})
export class AppModule {}
