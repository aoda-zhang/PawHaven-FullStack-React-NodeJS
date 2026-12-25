import type { GuideSlug } from '@pawhaven/shared/types';

export const guidePdfQueryKeys = {
  all: ['guidePdf'] as const,
  preview: (template: GuideSlug) => [...guidePdfQueryKeys.all, 'preview', template] as const,
};
