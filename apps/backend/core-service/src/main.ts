import '@nestjs/core';
import { bootstrapApp } from '@pawhaven/backend-core/setup';

import { AppModule } from './app.module.js';

// Temporary CI scope probe: backend-only source change.
bootstrapApp(AppModule).catch(() => {
  process.exitCode = 1;
});
