import { describe, expect, it } from 'vitest';

import {
  AnimalReportSchema,
  CreateReportAnimalResultSchema,
} from './ReportAnimal.schema.js';

const validReport = {
  animalType: 'cat',
  age: 'adult',
  size: 'small',
  animalCount: 1,
  appearance: { color: 'black' },
  location: { address: 'Central Park' },
  status: 'other',
  description: 'A stray cat needs help.',
  reporterPhotos: ['report-animal/photo-1.jpg', 'report-animal/photo-2.webp'],
  contactInfo: {},
};

describe('AnimalReportSchema API contract', () => {
  it('accepts a valid report containing uploaded storage keys', () => {
    expect(AnimalReportSchema.safeParse(validReport).success).toBe(true);
  });

  it('rejects public URLs where storage keys are required', () => {
    const result = AnimalReportSchema.safeParse({
      ...validReport,
      reporterPhotos: [
        'https://example.com/photo-1.jpg',
        'report-animal/photo-2.webp',
      ],
    });

    expect(result.success).toBe(false);
  });

  it('rejects a report with fewer than the required photos', () => {
    const result = AnimalReportSchema.safeParse({
      ...validReport,
      reporterPhotos: ['report-animal/photo-1.jpg'],
    });

    expect(result.success).toBe(false);
  });
});

describe('CreateReportAnimalResultSchema', () => {
  it('accepts a non-empty created report id', () => {
    expect(
      CreateReportAnimalResultSchema.parse({ id: 'RPT-123' }),
    ).toEqual({ id: 'RPT-123' });
  });

  it('rejects an empty created report id', () => {
    expect(
      CreateReportAnimalResultSchema.safeParse({ id: '' }).success,
    ).toBe(false);
  });
});
