import { ServiceUnavailableException } from '@nestjs/common';
import { HealthCheckError } from '@nestjs/terminus';
import { StynxHealthController } from '../../src/health.controller.js';
import type { StynxHealthService } from '../../src/health.service.js';
import type { StynxMetricsService } from '../../src/metrics.service.js';
import type { StynxHealthModuleOptions } from '../../src/tokens.js';

const CAUSES = {
  status: 'error',
  error: { postgres: { error: 'password authentication failed for user "app"' } },
  details: { postgres: { status: 'down', error: 'password authentication failed for user "app"' } },
};

function controller(options: StynxHealthModuleOptions): StynxHealthController {
  const healthService = {
    readiness: async () => {
      throw new HealthCheckError('stynx readiness failed', CAUSES);
    },
  } as unknown as StynxHealthService;
  return new StynxHealthController(healthService, {} as StynxMetricsService, options);
}

async function failure(options: StynxHealthModuleOptions): Promise<ServiceUnavailableException> {
  const caught = await controller(options)
    .readiness()
    .then(
      () => {
        throw new Error('readiness unexpectedly succeeded');
      },
      (error: unknown) => error,
    );
  expect(caught).toBeInstanceOf(ServiceUnavailableException);
  return caught as ServiceUnavailableException;
}

describe('StynxHealthController readinessDetails option', () => {
  it.each([
    ['defaults to expose', {}],
    ['expose', { readinessDetails: 'expose' as const }],
  ])('%s: the 503 body carries the dependency causes', async (_label, options) => {
    const error = await failure(options);
    expect(error.getStatus()).toBe(503);
    expect(error.getResponse()).toEqual(CAUSES);
  });

  it('omit: the 503 body is the fixed { status: "error" } shape without dependency details', async () => {
    const error = await failure({ readinessDetails: 'omit' });
    expect(error.getStatus()).toBe(503);
    expect(error.getResponse()).toEqual({ status: 'error' });
    expect(JSON.stringify(error.getResponse())).not.toContain('postgres');
  });

  it('omit: a successful readiness result is returned unchanged', async () => {
    const ready = { status: 'ok', info: {}, error: {}, details: {} };
    const healthService = { readiness: async () => ready } as unknown as StynxHealthService;
    const subject = new StynxHealthController(healthService, {} as StynxMetricsService, {
      readinessDetails: 'omit',
    });
    await expect(subject.readiness()).resolves.toBe(ready);
  });

  it('omit: non-terminus readiness failures are rethrown unchanged', async () => {
    const unexpected = new Error('unexpected');
    const healthService = {
      readiness: async () => {
        throw unexpected;
      },
    } as unknown as StynxHealthService;
    const subject = new StynxHealthController(healthService, {} as StynxMetricsService, {
      readinessDetails: 'omit',
    });
    await expect(subject.readiness()).rejects.toBe(unexpected);
  });
});
