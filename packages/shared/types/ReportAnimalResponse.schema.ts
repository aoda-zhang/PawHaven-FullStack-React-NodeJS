import { z } from 'zod';

export const CreateReportAnimalResultSchema = z.object({
  id: z.string().min(1),
});

export type CreateReportAnimalResult = z.infer<
  typeof CreateReportAnimalResultSchema
>;
