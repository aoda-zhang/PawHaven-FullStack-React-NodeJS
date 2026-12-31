import { z } from 'zod';

import {
  REPORT_PHOTO_COUNT_LIMITS,
  RescueAgeSchema,
} from '@pawhaven/shared/types';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;
const MAX_PHOTO_SIZE_MB = 2;
const MAX_ORIGINAL_PHOTO_SIZE_MB = 20;
const CONTACT_EMAIL_MAX_LENGTH = 100;

export const REPORT_PHOTO_LIMITS = {
  ...REPORT_PHOTO_COUNT_LIMITS,
  maxSizeBytes: MAX_PHOTO_SIZE_MB * BYTES_PER_MB,
  maxOriginalSizeBytes: MAX_ORIGINAL_PHOTO_SIZE_MB * BYTES_PER_MB,
  acceptedTypes: ['image/jpeg', 'image/png'],
  compressedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  accept: 'image/jpeg,image/png,.jpg,.jpeg,.png',
} as const;

export const IMAGE_UPLOAD_RULES = {
  maxEdge: 2000,
} as const;

const ANIMAL_TYPE_VALUES = ['cat', 'dog', 'other'] as const;
const SIZE_VALUES = ['small', 'medium', 'large'] as const;
const BEHAVIOR_VALUES = ['friendly', 'wary', 'aggressive', 'unknown'] as const;

export const ANIMAL_TYPES = ANIMAL_TYPE_VALUES.map((value) => ({ value }));
export const SIZES = SIZE_VALUES.map((value) => ({ value }));
export const BEHAVIORS = BEHAVIOR_VALUES.map((value) => ({ value }));

export type AnimalType = (typeof ANIMAL_TYPE_VALUES)[number];
export type Size = (typeof SIZE_VALUES)[number];
export type Behavior = (typeof BEHAVIOR_VALUES)[number];

export interface ReportAnimalFormMessages {
  colorRequired: string;
  addressRequired: string;
  photosInvalid: string;
  photosFormat: string;
  photosSize: string;
  photosRequired: string;
  photosMax: string;
  otherRequired: string;
  sizeRequired: string;
  ageRequired: string;
  behaviorRequired: string;
  emailInvalid: string;
  descriptionRequired: string;
  descriptionMax: string;
}

const isBrowserFile = (value: unknown): value is File =>
  typeof File !== 'undefined' && value instanceof File;

const animalTypeSchema = z.enum(ANIMAL_TYPE_VALUES);
const sizeSchema = z.enum(SIZE_VALUES);
const behaviorSchema = z.enum(BEHAVIOR_VALUES);

export const createReportAnimalFormSchema = (
  messages: ReportAnimalFormMessages,
) =>
  z
    .object({
      animalType: animalTypeSchema,
      animalCount: z.number().int().min(1),
      otherAnimalType: z.string(),
      coatColor: z.string().trim().min(1, messages.colorRequired),
      age: RescueAgeSchema.nullable(),
      size: sizeSchema.nullable(),
      behavior: behaviorSchema.nullable(),
      address: z.string().trim().min(1, messages.addressRequired),
      latitude: z.number().nullable(),
      longitude: z.number().nullable(),
      photos: z
        .array(
          z
            .custom<File>(isBrowserFile, messages.photosInvalid)
            .refine(
              (file) =>
                REPORT_PHOTO_LIMITS.compressedTypes.some(
                  (type) => type === file.type,
                ),
              messages.photosFormat,
            )
            .refine(
              (file) => file.size <= REPORT_PHOTO_LIMITS.maxSizeBytes,
              messages.photosSize,
            ),
        )
        .min(REPORT_PHOTO_LIMITS.min, messages.photosRequired)
        .max(REPORT_PHOTO_LIMITS.max, messages.photosMax),
      urgent: z.boolean(),
      description: z
        .string()
        .trim()
        .min(1, messages.descriptionRequired)
        .max(200, messages.descriptionMax),
      contactEmail: z
        .string()
        .trim()
        .email(messages.emailInvalid)
        .max(CONTACT_EMAIL_MAX_LENGTH, messages.emailInvalid)
        .or(z.literal('')),
    })
    .superRefine((data, ctx) => {
      if (data.animalType === 'other' && !data.otherAnimalType.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: messages.otherRequired,
          path: ['otherAnimalType'],
        });
      }
      if (data.size === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: messages.sizeRequired,
          path: ['size'],
        });
      }
      if (data.age === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: messages.ageRequired,
          path: ['age'],
        });
      }
      if (data.behavior === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: messages.behaviorRequired,
          path: ['behavior'],
        });
      }
    });

export type ReportAnimalFormValues = z.infer<
  ReturnType<typeof createReportAnimalFormSchema>
>;
