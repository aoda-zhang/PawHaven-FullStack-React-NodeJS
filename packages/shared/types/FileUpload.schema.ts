import { z } from 'zod';

export const uploadedFileSchema = z.object({
  key: z.string().min(1),
  size: z.number().int().nonnegative(),
  contentType: z.string().min(1),
});

export const fileUploadResultSchema = z.object({
  files: z.array(uploadedFileSchema),
});

export type UploadedFile = z.infer<typeof uploadedFileSchema>;
export type FileUploadResult = z.infer<typeof fileUploadResultSchema>;
