import { z } from 'zod';

/** Internal auth-service -> core-service response contract. */
export const VolunteerCountSchema = z.object({
  count: z.number().int().nonnegative(),
});

export type VolunteerCount = z.infer<typeof VolunteerCountSchema>;
