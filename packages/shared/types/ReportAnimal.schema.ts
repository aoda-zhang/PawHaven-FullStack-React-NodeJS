import { z } from 'zod';

import {
  AnimalAppearanceSchema,
  AnimalSizeSchema,
  AnimalTypeSchema,
  BehaviorSchema,
  RescueAgeSchema,
  RescueLocationSchema,
} from './Rescue.schema.js';

export const REPORT_PHOTO_COUNT_LIMITS = {
  min: 2,
  max: 5,
} as const;

const storageKeySchema = z
  .string()
  .min(1)
  .refine(
    (key) =>
      !key.includes('://') &&
      !key.startsWith('/') &&
      !key.split('/').includes('..'),
    'Each photo must be a storage key',
  );

export const reporterPhotosSchema = z
  .array(storageKeySchema)
  .min(REPORT_PHOTO_COUNT_LIMITS.min, 'At least 2 photos are required')
  .max(REPORT_PHOTO_COUNT_LIMITS.max, 'At most 5 photos are allowed');

const contactInfoSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(100, 'Email too long')
    .optional()
    .or(z.literal('')),
});

/**
 * API request contract for submitting an animal report.
 * Browser File objects and form-only values intentionally live in the portal.
 */
export const AnimalReportSchema = z
  .object({
    animalType: AnimalTypeSchema,
    otherAnimalType: z.string().trim().min(1).optional(),
    age: RescueAgeSchema,
    size: AnimalSizeSchema,
    animalCount: z.number().int().min(1, 'Animal count is required'),
    appearance: AnimalAppearanceSchema,
    location: RescueLocationSchema,
    behavior: BehaviorSchema,
    urgent: z.boolean(),
    description: z
      .string()
      .trim()
      .min(1, 'Description is required')
      .max(200, 'Description too long (max 200 characters)'),
    reporterPhotos: reporterPhotosSchema,
    contactInfo: contactInfoSchema,
  })
  .superRefine((data, ctx) => {
    if (data.animalType === 'other' && !data.otherAnimalType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Specify the animal type',
        path: ['otherAnimalType'],
      });
    }
    if (data.animalType !== 'other' && data.otherAnimalType !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Custom animal type is only valid when animalType is other',
        path: ['otherAnimalType'],
      });
    }
  });

export type AnimalReportDto = z.infer<typeof AnimalReportSchema>;

export const CreateReportAnimalResultSchema = z.object({
  id: z.string().min(1),
});

export type CreateReportAnimalResult = z.infer<
  typeof CreateReportAnimalResultSchema
>;
