import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from '../../../core/test/support/request-with-id.js';
import { StynxHealthModule } from '../../src/health.module.js';
import type { StynxHealthModuleOptions } from '../../src/tokens.js';

async function createHealthApp(options: StynxHealthModuleOptions): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [StynxHealthModule.forRoot(options)],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe('GET /readyz readinessDetails over HTTP', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("returns a fixed 503 body without dependency error details when readinessDetails is 'omit'", async () => {
    app = await createHealthApp({
      readinessDetails: 'omit',
      pgCheck: async () => {
        throw new Error('connect ECONNREFUSED 10.0.0.12:5432');
      },
    });

    const response = await request(app.getHttpServer()).get('/readyz').expect(503);

    expect(response.body).toEqual({ status: 'error' });
    expect(response.text).not.toContain('ECONNREFUSED');
    expect(response.text).not.toContain('postgres');
  });

  it("keeps the 200 readiness result when readinessDetails is 'omit' and every check passes", async () => {
    app = await createHealthApp({ readinessDetails: 'omit', pgCheck: async () => undefined });

    const response = await request(app.getHttpServer()).get('/readyz').expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.info.postgres).toEqual({ status: 'up' });
  });

  it("exposes the dependency causes in the 503 body when readinessDetails is 'expose'", async () => {
    app = await createHealthApp({
      readinessDetails: 'expose',
      pgCheck: async () => {
        throw new Error('postgres unavailable');
      },
    });

    const response = await request(app.getHttpServer()).get('/readyz').expect(503);

    expect(response.body.status).toBe('error');
    expect(response.body.error).toEqual({ postgres: { error: 'postgres unavailable' } });
  });
});
