import { z } from 'zod';

import { AnimalStatusSchema, AnimalStatus } from './AnimalStatus.js';
import {
  RescueAgeSchema,
  AnimalSizeSchema,
  BehaviorSchema,
  AnimalAppearanceSchema,
  RescueLocationSchema,
  RescueReporterSchema,
  RescueContactInfoSchema,
} from './Rescue.schema.js';

export const RescueDetailAppearanceSchema = AnimalAppearanceSchema;
export const RescueDetailLocationSchema = RescueLocationSchema;
export const RescueDetailReporterSchema = RescueReporterSchema;
export const RescueDetailContactInfoSchema = RescueContactInfoSchema;

export type RescueDetailAppearance = z.infer<typeof AnimalAppearanceSchema>;
export type RescueDetailLocation = z.infer<typeof RescueLocationSchema>;
export type RescueDetailReporter = z.infer<typeof RescueReporterSchema>;
export type RescueDetailContactInfo = z.infer<typeof RescueContactInfoSchema>;

export const RescueDetailSchema = z.object({
  id: z.string(),
  animalType: z.string(),
  age: RescueAgeSchema,
  status: AnimalStatusSchema.default(AnimalStatus.PENDING_REVIEW),
  statusDescription: z.string().nullish(),
  behavior: BehaviorSchema.optional(),
  urgent: z.boolean().optional(),
  description: z.string(),
  size: AnimalSizeSchema,
  animalCount: z.number().int(),
  appearance: AnimalAppearanceSchema,
  location: RescueLocationSchema,
  photos: z.array(z.string()).catch([]),
  distance: z.number(),
  reporter: RescueReporterSchema,
  reportedAt: z.string(),
});

export type RescueDetail = z.infer<typeof RescueDetailSchema>;
