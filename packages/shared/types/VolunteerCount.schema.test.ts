import { describe, expect, it } from 'vitest';

import { VolunteerCountSchema } from './VolunteerCount.schema.js';

describe('VolunteerCountSchema', () => {
  it('accepts a non-negative integer count', () => {
    expect(VolunteerCountSchema.parse({ count: 12 })).toEqual({ count: 12 });
  });

  it('rejects negative and fractional counts', () => {
    expect(VolunteerCountSchema.safeParse({ count: -1 }).success).toBe(false);
    expect(VolunteerCountSchema.safeParse({ count: 1.5 }).success).toBe(false);
  });
});
