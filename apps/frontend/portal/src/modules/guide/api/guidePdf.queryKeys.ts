export const guidePdfQueryKeys = {
  all: ['guidePdf'] as const,
  preview: (template: string) => [...guidePdfQueryKeys.all, 'preview', template] as const,
};
