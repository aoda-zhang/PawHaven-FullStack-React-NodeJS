import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import { HttpClientService, InjectPrisma } from '@pawhaven/backend-core';
import {
  databaseEngines,
  microServiceNames,
} from '@pawhaven/backend-core/constants';
import {
  AnimalStatus,
  ApiResponseEnvelope,
  HeroStats,
  HomeData,
  PublicAnimalStatusValues,
} from '@pawhaven/shared/types';
import { PrismaClient } from '@prismaClient/index.js';

import { AdoptionService } from '../adoption/adoption.service.js';
import { RescueService } from '../rescue/rescue.service.js';

@Injectable()
export class HomeService {
  private readonly authClient = this.httpClientService.create(
    microServiceNames.AUTH,
  );

  constructor(
    @InjectPrisma(databaseEngines.mongodb)
    private readonly prisma: PrismaClient,
    private readonly rescueService: RescueService,
    private readonly adoptionService: AdoptionService,
    private readonly httpClientService: HttpClientService,
    private readonly configService: ConfigService,
  ) {}

  async getStats(): Promise<HeroStats> {
    const enableAdoption = this.configService.getOrThrow<boolean>(
      'featureFlag.enableAdoption',
    );

    const [totalRescues, adoptedRescues, adoptedPets, totalVolunteers] =
      await Promise.all([
        this.prisma.animalReports.count({
          where: {
            deletedAt: { isSet: false },
            animalStatus: { in: [...PublicAnimalStatusValues] },
          },
        }),
        this.prisma.animalReports.count({
          where: {
            deletedAt: { isSet: false },
            animalStatus: AnimalStatus.ADOPTED,
          },
        }),
        enableAdoption
          ? this.prisma.adoptablePet.count({
              where: {
                deletedAt: { isSet: false },
                adoptionStatus: 'adopted',
              },
            })
          : Promise.resolve(0),
        this.getVolunteerCount(),
      ]);

    return {
      totalRescues,
      totalAdopted: enableAdoption ? adoptedRescues + adoptedPets : 0,
      totalVolunteers,
    };
  }

  async getHomeData(): Promise<HomeData> {
    const latestRescueLimit = this.configService.getOrThrow<number>(
      'featureFlag.latestRescueLimit',
    );
    const enableAdoption = this.configService.getOrThrow<boolean>(
      'featureFlag.enableAdoption',
    );

    const [heroStats, latestRescues, adoptablePets] = await Promise.all([
      this.getStats(),
      this.rescueService.findAll(undefined, latestRescueLimit),
      enableAdoption
        ? this.adoptionService.findAll(
            undefined,
            this.configService.getOrThrow<number>(
              'featureFlag.adoptablePetLimit',
            ),
          )
        : Promise.resolve([]),
    ]);

    return { heroStats, latestRescues, adoptablePets };
  }

  private async getVolunteerCount(): Promise<number> {
    const { data } =
      await this.authClient.get<ApiResponseEnvelope>('/volunteer-count');
    const { count } = data as { count: number };

    if (typeof count !== 'number') {
      throw new Error('Volunteer count response is invalid');
    }

    return count;
  }
}
