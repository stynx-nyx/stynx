// stynx-nyx/stynx#428: a verified token whose tenant_id names no platform tenant
// is refused with 403, through a cached tenant directory port.
import { Controller, ForbiddenException, Get, type ExecutionContext } from '@nestjs/common';
import { Reflector, type ModuleRef } from '@nestjs/core';
import { STYNX_PUBLIC_TENANT_ROUTE } from '@stynx-nyx/contracts';
import { Database } from '@stynx-nyx/data';
import { SessionRevocationList } from '@stynx-nyx/sessions';
import { StynxAuthModule } from '../../src/auth.module.js';
import {
  STYNX_PUBLIC_ROUTE,
  STYNX_READONLY_ROUTE,
  STYNX_SYSTEM_ROUTE,
} from '../../src/decorators.js';
import { StynxAuthGuard } from '../../src/stynx-auth.guard.js';
import {
  DatabaseTenantDirectory,
  STYNX_TENANT_DIRECTORY,
  type TenantDirectory,
} from '../../src/tenant-directory.js';

const KNOWN = '0197481e-6f84-77e4-8d6d-41f0b6fca9c1';
const UNKNOWN = '0197481e-6f84-77e4-8d6d-41f0b6fca9c2';

function context(request: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => 'handler',
    getClass: () => 'controller',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function claims(tenantId: string) {
  return {
    sid: 'sid-1',
    sub: 'user-1',
    tenantId,
    permissions: ['records:read:*'],
    roles: ['reader'],
    expiresAt: Math.floor(Date.now() / 1000) + 300,
    claims: {},
  };
}

function setup(
  options: {
    directory?: TenantDirectory | null | 'throws';
    publicTenantRoute?: { optionalAuth?: boolean };
  } = {},
) {
  const revocations = new SessionRevocationList();
  const moduleRef = {
    get: vi.fn((token: unknown) => {
      if (token === SessionRevocationList) return revocations;
      return undefined;
    }),
  } as unknown as ModuleRef;
  const reflector = {
    getAllAndOverride: vi.fn((key: symbol) => {
      if (key === STYNX_PUBLIC_TENANT_ROUTE) return options.publicTenantRoute ?? false;
      if (
        key === STYNX_PUBLIC_ROUTE ||
        key === STYNX_SYSTEM_ROUTE ||
        key === STYNX_READONLY_ROUTE
      ) {
        return false;
      }
      return undefined;
    }),
  };
  const validator = { validate: vi.fn(async (token: string) => claims(token)) };
  // 'throws' models a module without the provider: Nest's @Optional() injects
  // nothing, so the guard is constructed without a directory.
  const injected = options.directory === 'throws' ? undefined : options.directory;
  const guard = new StynxAuthGuard(moduleRef, reflector as never, validator as never, injected);
  const request = (tenantId: string) => ({ headers: { authorization: `Bearer ${tenantId}` } });
  return { guard, validator, request };
}

function directory(known: string[] = [KNOWN]) {
  return { exists: vi.fn(async ({ tenantId }: { tenantId: string }) => known.includes(tenantId)) };
}

describe('StynxAuthGuard tenant existence (#428)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('admits a token for a platform tenant and refuses an unknown tenant with 403 before any principal is set', async () => {
    const dir = directory();
    const { guard, request } = setup({ directory: dir });

    const known = request(KNOWN);
    await expect(guard.canActivate(context(known))).resolves.toBe(true);
    expect(known).toMatchObject({ tenantId: KNOWN, principal: { id: 'user-1' } });
    expect(dir.exists).toHaveBeenCalledWith({ tenantId: KNOWN, actorId: 'user-1' });

    const unknown = request(UNKNOWN);
    const refusal = guard.canActivate(context(unknown));
    await expect(refusal).rejects.toBeInstanceOf(ForbiddenException);
    await expect(refusal).rejects.toMatchObject({ status: 403, message: 'TENANT_ACCESS_DENIED' });
    expect(unknown).not.toHaveProperty('principal');
    expect(unknown).not.toHaveProperty('stynxClaims');
    expect(unknown).not.toHaveProperty('tenantId');
  });

  it('caches answers so the directory is not consulted per request, and expires them', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const dir = directory();
    const { guard, request } = setup({ directory: dir });

    for (let i = 0; i < 5; i += 1) {
      await guard.canActivate(context(request(KNOWN)));
      await guard.canActivate(context(request(UNKNOWN))).catch(() => undefined);
    }
    expect(dir.exists).toHaveBeenCalledTimes(2);

    // Unknown answers expire after 5 s, known answers after 60 s.
    vi.advanceTimersByTime(5_001);
    await guard.canActivate(context(request(KNOWN)));
    await guard.canActivate(context(request(UNKNOWN))).catch(() => undefined);
    expect(dir.exists).toHaveBeenCalledTimes(3);

    vi.advanceTimersByTime(55_000);
    await guard.canActivate(context(request(KNOWN)));
    expect(dir.exists).toHaveBeenCalledTimes(4);
  });

  it('shares one in-flight lookup between concurrent requests for the same tenant', async () => {
    let release!: (value: boolean) => void;
    const dir = { exists: vi.fn(() => new Promise<boolean>((resolve) => (release = resolve))) };
    const { guard, request } = setup({ directory: dir });

    const first = guard.canActivate(context(request(KNOWN)));
    const second = guard.canActivate(context(request(KNOWN)));
    await vi.waitFor(() => expect(dir.exists).toHaveBeenCalledTimes(1));
    release(true);
    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(dir.exists).toHaveBeenCalledTimes(1);
  });

  it('propagates a directory failure without caching it as an unknown tenant', async () => {
    const dir = {
      exists: vi
        .fn()
        .mockRejectedValueOnce(new Error('database unavailable'))
        .mockResolvedValueOnce(true),
    };
    const { guard, request } = setup({ directory: dir });

    await expect(guard.canActivate(context(request(KNOWN)))).rejects.toThrow(
      'database unavailable',
    );
    await expect(guard.canActivate(context(request(KNOWN)))).resolves.toBe(true);
    expect(dir.exists).toHaveBeenCalledTimes(2);
  });

  it('treats a non-boolean directory answer as unknown', async () => {
    const dir = { exists: vi.fn(() => 'yes' as unknown as boolean) };
    const { guard, request } = setup({ directory: dir });
    await expect(guard.canActivate(context(request(KNOWN)))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('bounds the cache by evicting the oldest answer', async () => {
    const dir = { exists: vi.fn(() => true) };
    const { guard, request } = setup({ directory: dir });
    const tenants = Array.from({ length: 10_001 }, (_, i) => `tenant-${i}`);
    for (const tenant of tenants) await guard.canActivate(context(request(tenant)));
    const cache = (guard as unknown as { tenantCache: Map<string, unknown> }).tenantCache;
    expect(cache.size).toBe(10_000);
    expect(cache.has('tenant-0')).toBe(false);
    expect(cache.has('tenant-10000')).toBe(true);

    // Refreshing an existing entry re-inserts it without evicting another one.
    (guard as unknown as { rememberTenant(t: string, k: boolean): void }).rememberTenant(
      'tenant-1',
      true,
    );
    expect(cache.size).toBe(10_000);
    expect([...cache.keys()].at(-1)).toBe('tenant-1');
  });

  it('performs no check when no directory is provided', async () => {
    for (const directoryOption of [undefined, null, 'throws'] as const) {
      const { guard, request } = setup({ directory: directoryOption });
      await expect(guard.canActivate(context(request(UNKNOWN)))).resolves.toBe(true);
    }
  });

  it('serves an optional public-tenant route nominally when the token names an unknown tenant', async () => {
    const dir = directory();
    const { guard, request } = setup({ directory: dir, publicTenantRoute: { optionalAuth: true } });

    const unknown = request(UNKNOWN);
    await expect(guard.canActivate(context(unknown))).resolves.toBe(true);
    expect(unknown).not.toHaveProperty('principal');
    expect(unknown).not.toHaveProperty('stynxClaims');

    const known = request(KNOWN);
    await expect(guard.canActivate(context(known))).resolves.toBe(true);
    expect(known).toMatchObject({ principal: { id: 'user-1' } });
  });
});

describe('DatabaseTenantDirectory', () => {
  function database(rows: Array<{ found: boolean }>) {
    const query = vi.fn(async () => ({ rows }));
    const db = {
      withRequestContext: vi.fn(async (_scope: unknown, fn: () => Promise<unknown>) => fn()),
      tx: vi.fn(async (fn: (trx: unknown) => Promise<unknown>, _options: unknown) => fn({ query })),
    };
    return { db, query };
  }

  it('reads tenancy.tenants in a read-only transaction scoped to the looked-up tenant', async () => {
    const { db, query } = database([{ found: true }]);
    const directory = new DatabaseTenantDirectory(db as unknown as Database);
    await expect(directory.exists({ tenantId: KNOWN, actorId: 'user-1' })).resolves.toBe(true);
    expect(db.withRequestContext).toHaveBeenCalledWith(
      { tenantId: KNOWN, actorId: 'user-1' },
      expect.any(Function),
    );
    expect(db.tx).toHaveBeenCalledWith(expect.any(Function), { readonly: true });
    expect(query).toHaveBeenCalledWith(
      'select exists (select 1 from tenancy.tenants where id = $1::uuid) as found',
      [KNOWN],
    );
  });

  it('answers false for a missing row, an empty result, or a non-UUID id without querying', async () => {
    const missing = database([{ found: false }]);
    await expect(
      new DatabaseTenantDirectory(missing.db as unknown as Database).exists({
        tenantId: UNKNOWN,
        actorId: 'u',
      }),
    ).resolves.toBe(false);
    const empty = database([]);
    await expect(
      new DatabaseTenantDirectory(empty.db as unknown as Database).exists({
        tenantId: UNKNOWN,
        actorId: 'u',
      }),
    ).resolves.toBe(false);
    const malformed = database([{ found: true }]);
    await expect(
      new DatabaseTenantDirectory(malformed.db as unknown as Database).exists({
        tenantId: 'tenant-1',
        actorId: 'u',
      }),
    ).resolves.toBe(false);
    expect(malformed.db.withRequestContext).not.toHaveBeenCalled();
  });
});

describe('StynxAuthModule tenant directory provider', () => {
  function provider(options: Parameters<typeof StynxAuthModule.forRoot>[0]) {
    const found = StynxAuthModule.forRoot(options).providers?.find(
      (entry) =>
        typeof entry === 'object' && 'provide' in entry && entry.provide === STYNX_TENANT_DIRECTORY,
    ) as { useFactory: (database?: Database) => TenantDirectory | null; inject: unknown[] };
    return found;
  }

  it('defaults to the platform tenant table when Database is available, and is overridable or disabled', () => {
    const base = provider({});
    expect(base.inject).toEqual([{ token: Database, optional: true }]);
    expect(base.useFactory({} as Database)).toBeInstanceOf(DatabaseTenantDirectory);
    expect(base.useFactory(undefined)).toBe(null);

    const custom: TenantDirectory = { exists: () => true };
    expect(provider({ tenantDirectory: custom }).useFactory({} as Database)).toBe(custom);
    expect(provider({ tenantDirectory: null }).useFactory({} as Database)).toBe(null);
    expect(StynxAuthModule.forRoot({}).exports).toContain(STYNX_TENANT_DIRECTORY);
  });
});

describe('public route marker (#429)', () => {
  it('is the core marker, so a route marked through @stynx-nyx/core passes the guard without a token', async () => {
    const core = await import('@stynx-nyx/core');
    expect(STYNX_PUBLIC_ROUTE).toBe(core.STYNX_PUBLIC_ROUTE);

    @Controller()
    class ProbeController {
      @Get('/healthz')
      liveness() {
        return { status: 'ok' };
      }
    }
    Reflect.defineMetadata(core.STYNX_PUBLIC_ROUTE, true, ProbeController.prototype.liveness);

    const validator = { validate: vi.fn() };
    const guard = new StynxAuthGuard(
      { get: vi.fn() } as unknown as ModuleRef,
      new Reflector(),
      validator as never,
    );
    const request = { headers: {} };
    const probe = {
      getHandler: () => ProbeController.prototype.liveness,
      getClass: () => ProbeController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(probe)).resolves.toBe(true);
    expect(validator.validate).not.toHaveBeenCalled();
  });
});
