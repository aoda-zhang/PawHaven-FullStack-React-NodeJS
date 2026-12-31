// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { createReportAnimalFormSchema } from '../components/reportAnimal.form.schema.js';

const messages = {
  colorRequired: 'color',
  addressRequired: 'address',
  photosInvalid: 'invalid',
  photosFormat: 'format',
  photosSize: 'size',
  photosRequired: 'required',
  photosMax: 'max',
  otherRequired: 'other',
  sizeRequired: 'size',
  ageRequired: 'age',
  behaviorRequired: 'behavior',
  emailInvalid: 'email',
  descriptionRequired: 'description',
  descriptionMax: 'descriptionMax',
};

const photosSchema = createReportAnimalFormSchema(messages).shape.photos;

const photo = (name: string, type: string, bytes = 1_000) =>
  new File([new Uint8Array(bytes)], name, { type });

describe('report animal form photo validation', () => {
  it('accepts WebP images produced by browser compression', () => {
    const result = photosSchema.safeParse([
      photo('transparent.webp', 'image/webp'),
      photo('other.webp', 'image/webp'),
    ]);

    expect(result.success).toBe(true);
  });

  it('rejects unsupported image types', () => {
    const result = photosSchema.safeParse([
      photo('a.gif', 'image/gif'),
      photo('b.gif', 'image/gif'),
    ]);

    expect(result.success).toBe(false);
  });
});
