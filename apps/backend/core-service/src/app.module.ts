import { join } from 'path';

import { AdoptionModule } from '@modules/adoption/adoption.module.js';
import { AnimalFollowModule } from '@modules/animal-follow/animalFollow.module.js';
import { BootstrapModule } from '@modules/bootstrap/bootstrap.module.js';
import { GuideModule } from '@modules/guide/guide.module.js';
import { HomeModule } from '@modules/home/home.module.js';
import { GeocodeModule } from '@modules/geocode/geocode.module.js';
import { RescueModule } from '@modules/rescue/rescue.module.js';
import { ReportAnimalModule } from '@modules/report-animal/reportAnimal.module.js';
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

import { coreServiceConfigSchema } from './config/Config.schema.js';

const configContext = import.meta.webpackContext('./config', {
  recursive: true,
  regExp: /\\/env\\/index\\.json$/,
});

@Module({
  imports: [
    SharedModule.forRoot({
      serviceRoot: join(import.meta.dirname, '..'),
      serviceName: microServiceNames.CORE,
      configSources: collectServiceConfigSources(configContext),
      configSchema: coreServiceConfigSchema,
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
    HomeModule,
    GeocodeModule,
    BootstrapModule,
    RescueModule,
    ReportAnimalModule,
    AdoptionModule,
    AnimalFollowModule,
    GuideModule,
  ],
})
export class AppModule {}
