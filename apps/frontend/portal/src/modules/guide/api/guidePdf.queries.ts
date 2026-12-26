import { queryOptions, useQuery } from '@tanstack/react-query';

import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from './guidePdf.api';
import { guidePdfQueryKeys } from './guidePdf.queryKeys';

export const guidePdfPreviewQueryOptions = (
  template: GuideSlug,
  locale: string,
) =>
  queryOptions({
    queryKey: guidePdfQueryKeys.preview(template, locale),
    queryFn: ({ signal }) => downloadGuidePdf(template, signal),
    // The preview owns this Blob. Do not retain it after the last observer closes.
    gcTime: 0,
  });

export const useGuidePdfPreview = (
  template: GuideSlug,
  locale: string,
  open: boolean,
) =>
  useQuery({
    ...guidePdfPreviewQueryOptions(template, locale),
    enabled: open,
  });
