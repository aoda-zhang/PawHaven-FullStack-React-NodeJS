import type { GuideSlug } from '@pawhaven/shared/types';
import { useMutation } from '@tanstack/react-query';

import { downloadGuidePdf } from './guidePdf.api';

const guidePdfMutationKeys = {
  download: (slug: GuideSlug) => ['guide', 'pdf', 'download', slug] as const,
};

export const useDownloadGuidePdf = (slug: GuideSlug) =>
  useMutation({
    mutationKey: guidePdfMutationKeys.download(slug),
    mutationFn: () => downloadGuidePdf(slug),
  });
