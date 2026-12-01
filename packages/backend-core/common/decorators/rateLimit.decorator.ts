import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_METADATA_KEY = 'rateLimit:skip';

export const SkipRateLimit = (): ReturnType<typeof SetMetadata> =>
  SetMetadata(RATE_LIMIT_METADATA_KEY, true);
