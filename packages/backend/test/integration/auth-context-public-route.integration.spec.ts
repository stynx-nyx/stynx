import { Controller, Get, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Public } from '@stynx-nyx/auth';
import { InvalidCredentialError } from '@stynx-nyx/contracts';
import { StynxCoreModule } from '@stynx-nyx/core';
import request from '../../../core/test/support/request-with-id.js';
import { z } from 'zod';
import { AuthContextGuard } from '../../src/auth/auth-context.guard.js';
import { StynxAuthModule } from '../../src/auth/auth.module.js';

const ACTOR = '0197481e-7294-7c53-8b03-5c36d7c2831a';
const TENANT = '0197481e-6f84-77e4-8d6d-41f0b6fca9c1';

const verifierCalls: Array<string | string[] | undefined> = [];
async function verifyAuthorizationHeader(header: string | string[] | undefined) {
  verifierCalls.push(header);
  if (header === 'Bearer valid') {
    return { principal: { id: ACTOR, roles: [], permissions: [], tenants: [TENANT], claims: {} } };
  }
  if (header === 'Bearer jwks-error') throw new Error('JWKS unavailable');
  throw new InvalidCredentialError('signature verification failed');
}

@Controller('/routes')
class RoutesController {
  @Get('/public')
  @Public()
  open() {
    return { status: 'public' };
  }

  @Get('/protected')
  closed() {
    return { status: 'protected' };
  }
}

@Controller('/public-class')
@Public()
class PublicClassController {
  @Get()
  open() {
    return { status: 'public-class' };
  }
}

@Module({
  imports: [StynxAuthModule.forRoot({ tokenVerifier: { verifyAuthorizationHeader } })],
  controllers: [RoutesController, PublicClassController],
  providers: [{ provide: APP_GUARD, useExisting: AuthContextGuard }],
})
class PublicRouteModule {}

describe('AuthContextGuard @Public() and credential-error HTTP contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const testing = await Test.createTestingModule({
      imports: [
        StynxCoreModule.forRoot({ appName: 'auth-context-public-route', schema: z.object({}) }),
        PublicRouteModule,
      ],
    }).compile();
    app = testing.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    verifierCalls.length = 0;
  });

  it('serves @Public() handlers and controllers without a bearer and without calling the verifier', async () => {
    await request(app.getHttpServer())
      .get('/routes/public')
      .expect(200)
      .expect({ status: 'public' });
    await request(app.getHttpServer())
      .get('/public-class')
      .expect(200)
      .expect({ status: 'public-class' });
    expect(verifierCalls).toEqual([]);
  });

  it('answers 401 when the verifier rejects the credential on a protected route', async () => {
    const response = await request(app.getHttpServer())
      .get('/routes/protected')
      .set('authorization', 'Bearer forged')
      .expect(401);
    expect(response.body).toEqual({
      message: 'Invalid bearer token',
      error: 'Unauthorized',
      statusCode: 401,
    });
    await request(app.getHttpServer()).get('/routes/protected').expect(401);
    expect(verifierCalls).toEqual(['Bearer forged', undefined]);
  });

  it('still authenticates protected routes and propagates verifier infrastructure failures', async () => {
    await request(app.getHttpServer())
      .get('/routes/protected')
      .set('authorization', 'Bearer valid')
      .expect(200)
      .expect({ status: 'protected' });
    await request(app.getHttpServer())
      .get('/routes/protected')
      .set('authorization', 'Bearer jwks-error')
      .expect(500);
  });
});
