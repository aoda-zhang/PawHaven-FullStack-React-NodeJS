import type { HealthIndicatorFunction } from '@nestjs/terminus';

/** A service-owned adapter that exposes one Terminus readiness check. */
export interface HealthReadinessCheck {
  getCheck(): HealthIndicatorFunction;
}
