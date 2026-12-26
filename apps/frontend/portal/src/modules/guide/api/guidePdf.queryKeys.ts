import type { GuideSlug } from '@pawhaven/shared/types';

export const guidePdfQueryKeys = {
  all: ['guidePdf'] as const,
  preview: (template: GuideSlug, locale: string) =>
    [...guidePdfQueryKeys.all, 'preview', template, locale] as const,
};
