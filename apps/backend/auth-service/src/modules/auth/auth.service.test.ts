import crypto from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { cookieKeys, userRoles } from '@pawhaven/backend-core/constants';
import type { PrismaClient } from '@prismaClient/index.js';
import type { Request } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from './auth.service.js';

const configValues: Record<string, number> = {
  'auth.jwtExpiresIn': 900,
  'auth.refreshTokenExpiresIn': 86_400,
  'auth.sessionExpiresIn': 604_800,
  'auth.refreshTokenRotationWindowSeconds': 3_600,
};

const createHarness = () => {
  const config = {
    getOrThrow: vi.fn((key: string) => configValues[key]),
    get: vi.fn((key: string) => (key === 'http.env' ? 'test' : undefined)),
  };
  const jwt = {
    sign: vi.fn(() => 'signed-access-token'),
  };
  const prisma = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  };

  const service = new AuthService(
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    prisma as unknown as PrismaClient,
  );

  return { service, config, jwt, prisma };
};

describe('AuthService', () => {
  let harness: ReturnType<typeof createHarness>;

  beforeEach(() => {
    harness = createHarness();
  });

  describe('getTokenFromRequest', () => {
    it('reads the refresh token from the configured cookie', () => {
      const request = {
        cookies: { [cookieKeys.refresh_token]: 'refresh-token' },
      } as unknown as Request;

      expect(harness.service.getTokenFromRequest(request, 'refresh')).toBe(
        'refresh-token',
      );
    });

    it('returns undefined when the cookie is absent', () => {
      expect(
        harness.service.getTokenFromRequest({ cookies: {} } as unknown as Request, 'access'),
      ).toBeUndefined();
    });
  });

  describe('getCurrentUser', () => {
    it('returns the safe user profile fields', async () => {
      harness.prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        username: 'user',
        status: 'active',
        deletedAt: null,
      });

      await expect(harness.service.getCurrentUser('user-1')).resolves.toEqual({
        userId: 'user-1',
        email: 'user@example.com',
        username: 'user',
        status: 'active',
      });
    });

    it('rejects a missing user', async () => {
      harness.prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        harness.service.getCurrentUser('missing'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a deleted user', async () => {
      harness.prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        username: null,
        status: 'active',
        deletedAt: new Date(),
      });

      await expect(
        harness.service.getCurrentUser('user-1'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('does not query the database when no refresh token is supplied', async () => {
      await harness.service.logout();

      expect(harness.prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('hashes the refresh token before revoking its session', async () => {
      const refreshToken = 'plain-refresh-token';
      const hashedToken = crypto
        .createHash('sha256')
        .update(refreshToken)
        .digest('hex');

      await harness.service.logout(refreshToken);

      expect(harness.prisma.user.updateMany).toHaveBeenCalledWith({
        where: { refreshToken: hashedToken },
        data: {
          refreshToken: null,
          refreshTokenExpiresAt: null,
          sessionExpiresAt: null,
        },
      });
    });
  });

  describe('getVolunteerCount', () => {
    it('counts non-deleted volunteer accounts', async () => {
      harness.prisma.user.count.mockResolvedValue(3);

      await expect(harness.service.getVolunteerCount()).resolves.toBe(3);
      expect(harness.prisma.user.count).toHaveBeenCalledWith({
        where: {
          deletedAt: { isSet: false },
          roles: { has: userRoles.volunteer },
        },
      });
    });
  });

  describe('optInVolunteer', () => {
    it('adds the volunteer role without removing existing roles', async () => {
      harness.prisma.user.findUnique.mockResolvedValue({
        roles: ['member'],
      });

      await harness.service.optInVolunteer('user-1');

      expect(harness.prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: {
          roles: { set: ['member', userRoles.volunteer] },
        },
      });
    });

    it('does not write when the user already has the volunteer role', async () => {
      harness.prisma.user.findUnique.mockResolvedValue({
        roles: [userRoles.volunteer],
      });

      await harness.service.optInVolunteer('user-1');

      expect(harness.prisma.user.update).not.toHaveBeenCalled();
    });

    it('does nothing when the user cannot be found', async () => {
      harness.prisma.user.findUnique.mockResolvedValue(null);

      await harness.service.optInVolunteer('missing');

      expect(harness.prisma.user.update).not.toHaveBeenCalled();
    });
  });
});
