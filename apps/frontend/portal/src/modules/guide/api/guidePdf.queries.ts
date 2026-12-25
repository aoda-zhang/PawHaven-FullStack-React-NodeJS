import { queryOptions, useQuery } from '@tanstack/react-query';

import type { GuideSlug } from '@pawhaven/shared/types';

import { downloadGuidePdf } from './guidePdf.api';
import { guidePdfQueryKeys } from './guidePdf.queryKeys';

export const guidePdfPreviewQueryOptions = (template: GuideSlug) =>
  queryOptions({
    queryKey: guidePdfQueryKeys.preview(template),
    queryFn: () => downloadGuidePdf(template),
  });

export const useGuidePdfPreview = (template: GuideSlug, open: boolean) =>
  useQuery({
    ...guidePdfPreviewQueryOptions(template),
    enabled: open,
  });
