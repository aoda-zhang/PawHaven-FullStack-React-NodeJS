import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { RATE_LIMIT_METADATA_KEY } from '@pawhaven/backend-core/decorators';
import type { Request } from 'express';

import { isSensitiveAuthPath, type ThrottleConfig } from './gatewayThrottle.js';

type Window = {
  count: number;
  resetAt: number;
};

type Limiter = {
  name: string;
  ttlMs: number;
  limit: number;
};

const MAX_TRACKED_CLIENTS = 10_000;
const TOO_MANY_REQUESTS = 'Too Many Requests';
const UNKNOWN_CLIENT = 'unknown';
const AUTH_LIMITER = 'auth';

@Injectable()
export class GatewayThrottleGuard implements CanActivate {
  private readonly buckets = new Map<string, Window>();

  private readonly limiters: Limiter[];

  constructor(
    configService: ConfigService,
    private readonly reflector: Reflector,
  ) {
    const throttle = configService.getOrThrow<ThrottleConfig>('throttle');
    this.limiters = [
      { name: 'default', ttlMs: throttle.ttlMs, limit: throttle.limit },
      {
        name: AUTH_LIMITER,
        ttlMs: throttle.authTtlMs,
        limit: throttle.authLimit,
      },
    ];
  }

  canActivate(context: ExecutionContext): boolean {
    const skipRateLimit = this.reflector.getAllAndOverride<boolean>(
      RATE_LIMIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<Request>();
    const client =
      request.ip || request.socket?.remoteAddress || UNKNOWN_CLIENT;
    const isAuthPath = !skipRateLimit && isSensitiveAuthPath(context);

    const allowed = this.limiters
      .filter(
        (limiter) =>
          !skipRateLimit &&
          (limiter.name !== AUTH_LIMITER || isAuthPath),
      )
      .every((limiter) => this.consume(`${limiter.name}:${client}`, limiter));

    if (!allowed) {
      throw new HttpException(TOO_MANY_REQUESTS, HttpStatus.TOO_MANY_REQUESTS);
    }

    return allowed;
  }

  private consume(key: string, limiter: Limiter): boolean {
    const now = Date.now();
    const current = this.buckets.get(key);

    if (!current || current.resetAt <= now) {
      this.sweep(now);
      this.buckets.set(key, { count: 1, resetAt: now + limiter.ttlMs });
      return true;
    }

    current.count += 1;
    return current.count <= limiter.limit;
  }

  private sweep(now: number): void {
    if (this.buckets.size < MAX_TRACKED_CLIENTS) {
      return;
    }
    this.buckets.forEach((window, key) => {
      if (window.resetAt <= now) {
        this.buckets.delete(key);
      }
    });
  }
}
