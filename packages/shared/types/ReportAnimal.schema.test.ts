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
  behavior: 'friendly',
  urgent: false,
  description: 'A stray cat needs help.',
  reporterPhotos: ['report-animal/photo-1.jpg', 'report-animal/photo-2.webp'],
  contactInfo: {},
};

describe('AnimalReportSchema API contract', () => {
  it('accepts a valid report containing uploaded storage keys', () => {
    expect(AnimalReportSchema.safeParse(validReport).success).toBe(true);
  });

  it('rejects animal categories outside the shared vocabulary', () => {
    expect(
      AnimalReportSchema.safeParse({ ...validReport, animalType: 'horse' }).success,
    ).toBe(false);
  });

  it('rejects age values outside the shared vocabulary', () => {
    expect(
      AnimalReportSchema.safeParse({ ...validReport, age: 'senior' }).success,
    ).toBe(false);
  });

  it('rejects size values outside the shared vocabulary', () => {
    expect(
      AnimalReportSchema.safeParse({ ...validReport, size: 'extra-large' }).success,
    ).toBe(false);
  });

  it('accepts a custom animal value when the category is other', () => {
    expect(
      AnimalReportSchema.safeParse({
        ...validReport,
        animalType: 'other',
        otherAnimalType: 'rabbit',
      }).success,
    ).toBe(true);
  });

  it('requires a custom value when animalType is other', () => {
    expect(
      AnimalReportSchema.safeParse({ ...validReport, animalType: 'other' }).success,
    ).toBe(false);
  });

  it('rejects a custom animal value for a standard category', () => {
    expect(
      AnimalReportSchema.safeParse({
        ...validReport,
        otherAnimalType: 'rabbit',
      }).success,
    ).toBe(false);
  });

  it('rejects behavior values outside the shared vocabulary', () => {
    expect(
      AnimalReportSchema.safeParse({ ...validReport, behavior: 'calm' }).success,
    ).toBe(false);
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
