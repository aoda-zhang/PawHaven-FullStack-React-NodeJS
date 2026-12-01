import { HealthModule as SharedHealthModule } from '@pawhaven/backend-core/health';

import { PrismaReadinessCheck } from './prismaReadinessCheck.provider.js';

export const HealthModule = SharedHealthModule.register({
  readinessChecks: [PrismaReadinessCheck],
});
