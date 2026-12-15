import { CanActivate, Controller, Get, Injectable, Module, Post, UseGuards } from '@nestjs/common';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { z } from 'zod';
import { StynxCoreModule } from '../../src/core.module.js';
import { RequestContext } from '../../src/request-context.js';
import { isRequestId } from '../../src/request-id.js';

const REQUEST_ID = '0190abcd-1234-7abc-89ab-0123456789ab';
const REJECTION = { code: 'VALIDATION', messageKey: 'REQUEST_ID_INVALID', requestId: null };

@Injectable()
class SeenGuard implements CanActivate {
  seen: { requestId: string; minted: boolean } | undefined;

  constructor(private readonly context: RequestContext) {}

  canActivate(_executionContext: ExecutionContext): boolean {
    this.seen = { requestId: this.context.requestId, minted: this.context.requestIdServerMinted };
    return true;
  }
}

@Controller()
@UseGuards(SeenGuard)
class MintController {
  constructor(private readonly context: RequestContext) {}

  @Post('/webhooks/:provider')
  webhook() {
    return { requestId: this.context.requestId, minted: this.context.requestIdServerMinted };
  }

  @Get('/streams/:topic')
  stream() {
    return { requestId: this.context.requestId, minted: this.context.requestIdServerMinted };
  }

  @Get('/strict')
  strict() {
    return { requestId: this.context.requestId };
  }
}

@Module({
  imports: [
    StynxCoreModule.forRoot({
      appName: 'mint-sync',
      schema: z.object({}),
      requestId: {
        mintWhenAbsent: [
          { method: 'POST', path: '/webhooks/:provider' },
          (req) => req.method === 'GET' && req.path.startsWith('/streams/'),
        ],
      },
    }),
  ],
  controllers: [MintController],
  providers: [SeenGuard],
})
class MintModule {}

@Module({
  imports: [
    StynxCoreModule.forRootAsync({
      useFactory: async () => ({
        appName: 'mint-async',
        schema: z.object({}),
        requestId: { mintWhenAbsent: [{ method: 'POST', path: /^\/webhooks\/pec$/u }] },
      }),
    }),
    // A transitive core import without rules does not cancel the app's rules.
    StynxCoreModule.forRoot({ appName: 'mint-transitive', schema: z.object({}) }),
  ],
  controllers: [MintController],
  providers: [SeenGuard],
})
class AsyncMintModule {}

@Module({
  imports: [StynxCoreModule.forRoot({ appName: 'mint-strict', schema: z.object({}) })],
  controllers: [MintController],
  providers: [SeenGuard],
})
class StrictModule {}

async function boot(module: unknown): Promise<{ app: INestApplication; guard: SeenGuard }> {
  const moduleRef = await Test.createTestingModule({ imports: [module as never] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return { app, guard: moduleRef.get(SeenGuard) };
}

describe('requestId.mintWhenAbsent', () => {
  let app: INestApplication;
  let guard: SeenGuard;
  let strictApp: INestApplication;

  beforeAll(async () => {
    ({ app, guard } = await boot(MintModule));
    ({ app: strictApp } = await boot(StrictModule));
  });

  afterAll(async () => {
    await app?.close();
    await strictApp?.close();
  });

  it('mints, flags and echoes a UUIDv7 before any guard for an id-less listed route', async () => {
    guard.seen = undefined;
    const response = await request(app.getHttpServer())
      .post('/webhooks/renach?attempt=2')
      .expect(201);
    const body = response.body as { requestId: string; minted: boolean };

    expect(isRequestId(body.requestId)).toBe(true);
    expect(body.minted).toBe(true);
    expect(response.headers['x-request-id']).toBe(body.requestId);
    expect(guard.seen).toEqual({ requestId: body.requestId, minted: true });
  });

  it('mints a fresh id per request and honours predicate rules', async () => {
    const first = await request(app.getHttpServer()).get('/streams/notices').expect(200);
    const second = await request(app.getHttpServer()).get('/streams/notices').expect(200);
    const a = first.body as { requestId: string; minted: boolean };
    const b = second.body as { requestId: string; minted: boolean };

    expect(a.minted).toBe(true);
    expect(isRequestId(a.requestId)).toBe(true);
    expect(a.requestId).not.toBe(b.requestId);
  });

  it('keeps a valid client id on a listed route and does not flag it', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/sefaz')
      .set('x-request-id', REQUEST_ID)
      .expect(201)
      .expect('x-request-id', REQUEST_ID)
      .expect({ requestId: REQUEST_ID, minted: false });
  });

  it('still rejects a present but invalid id on a listed route (SM-15)', async () => {
    guard.seen = undefined;
    const response = await request(app.getHttpServer())
      .post('/webhooks/sefaz')
      .set('x-request-id', 'not-a-uuidv7')
      .expect(400)
      .expect(REJECTION);
    expect(response.headers['x-request-id']).toBe(undefined);
    expect(guard.seen).toBe(undefined);
  });

  it('still rejects a missing id on unlisted routes and methods', async () => {
    await request(app.getHttpServer()).get('/strict').expect(400).expect(REJECTION);
    await request(app.getHttpServer()).get('/webhooks/renach').expect(400).expect(REJECTION);
    await request(app.getHttpServer()).post('/webhooks/a/b').expect(400).expect(REJECTION);
  });

  it('applies forRootAsync rules alongside a transitive core import without rules', async () => {
    const booted = await boot(AsyncMintModule);
    try {
      const response = await request(booted.app.getHttpServer()).post('/webhooks/pec').expect(201);
      expect((response.body as { minted: boolean }).minted).toBe(true);
      await request(booted.app.getHttpServer())
        .post('/webhooks/renach')
        .expect(400)
        .expect(REJECTION);
    } finally {
      await booted.app.close();
    }
  });

  it('is strict by default and never leaks rules between applications in one process', async () => {
    await request(strictApp.getHttpServer()).post('/webhooks/renach').expect(400).expect(REJECTION);
    await request(strictApp.getHttpServer()).get('/streams/notices').expect(400).expect(REJECTION);
  });
});
