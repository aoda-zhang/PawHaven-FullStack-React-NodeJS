import { useMutation } from '@tanstack/react-query';

import { downloadGuidePdf } from './guidePdf.api';

export const useDownloadGuidePdf = () =>
  useMutation({
    mutationKey: ['guide', 'pdf', 'download'],
    mutationFn: downloadGuidePdf,
  });
