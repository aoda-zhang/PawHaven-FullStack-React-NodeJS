import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import { HttpExceptionFilter } from './httpExceptionFilter.js';
import { HttpSuccessInterceptor } from './httpInterceptor.js';

const terminusResult = {
  status: 'error',
  info: {},
  error: {
    mongodb: {
      status: 'down',
      message: 'MongoDB ping failed',
    },
  },
  details: {
    mongodb: {
      status: 'down',
      message: 'MongoDB ping failed',
    },
  },
};

@Controller()
class TerminusHealthProbeController {
  @Get('/health/live')
  live() {
    return {
      status: 'ok',
      info: { process: { status: 'up' } },
      error: {},
      details: { process: { status: 'up' } },
    };
  }

  @Get('/health/ready')
  ready(): never {
    throw new HttpException(terminusResult, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

describe('Terminus health response integration', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('preserves the standard Terminus success payload', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TerminusHealthProbeController],
      providers: [
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: HttpSuccessInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.init();

    const response = await request(app.getHttpServer()).get('/health/live');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body).toEqual({
      status: 'ok',
      info: { process: { status: 'up' } },
      error: {},
      details: { process: { status: 'up' } },
    });
  });

  it('preserves the standard Terminus success payload for trailing-slash routes', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TerminusHealthProbeController],
      providers: [
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: HttpSuccessInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.init();

    const response = await request(app.getHttpServer()).get('/health/live/');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body.status).toBe('ok');
  });

  it('preserves the standard Terminus failure payload and 503 status', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TerminusHealthProbeController],
      providers: [
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: HttpSuccessInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.init();

    const response = await request(app.getHttpServer()).get('/health/ready');

    expect(response.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(response.body).toEqual(terminusResult);
  });

  it('preserves the 503 Terminus failure payload for trailing-slash routes', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TerminusHealthProbeController],
      providers: [
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: HttpSuccessInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    await app.init();

    const response = await request(app.getHttpServer()).get('/health/ready/');

    expect(response.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(response.body).toEqual(terminusResult);
  });
});
