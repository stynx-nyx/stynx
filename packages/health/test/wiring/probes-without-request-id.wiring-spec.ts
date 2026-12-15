// stynx-nyx/stynx#424: orchestrators probe /healthz and /readyz with no
// X-Request-Id. With the core pipeline installed both must answer 200, while any
// other route still requires the id.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { StynxCoreModule } from '@stynx-nyx/core';
import supertest from 'supertest';
import { StynxHealthModule } from '../../src/health.module.js';

// A pass-through configuration schema: health declares no zod dependency.
const passThroughSchema = {
  safeParseAsync: async (data: unknown) => ({ success: true as const, data }),
} as unknown as Parameters<typeof StynxCoreModule.forRoot>[0]['schema'];

describe('id-less liveness and readiness probes', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        StynxCoreModule.forRoot({ appName: 'health-probes', schema: passThroughSchema }),
        StynxHealthModule.forRoot({ pgCheck: async () => undefined }),
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 200 to GET and HEAD /healthz and /readyz without X-Request-Id', async () => {
    const server = app.getHttpServer();
    await supertest(server).get('/healthz').expect(200).expect({ status: 'ok' });
    await supertest(server).head('/healthz').expect(200);
    const readiness = await supertest(server).get('/readyz').expect(200);
    expect(readiness.body).toMatchObject({ status: 'ok' });
    await supertest(server).head('/readyz').expect(200);
  });

  it('still rejects an id-less request to a non-probe route', async () => {
    await supertest(app.getHttpServer())
      .get('/metrics')
      .expect(400)
      .expect({ code: 'VALIDATION', messageKey: 'REQUEST_ID_INVALID', requestId: null });
  });
});
