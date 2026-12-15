import 'reflect-metadata';
import { Controller, Get, SetMetadata, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  InvalidCredentialError,
  STYNX_PUBLIC_TENANT_ROUTE,
  STYNX_VERIFIED_TENANT_ID,
} from '@stynx-nyx/contracts';
import { STYNX_PUBLIC_ROUTE } from '@stynx-nyx/core';
import { AuthContextGuard } from '../../src/auth/auth-context.guard.js';

const PRINCIPAL = {
  id: 'p-1',
  roles: [],
  permissions: [],
  tenants: ['t-1'],
  claims: { sub: 'p-1' },
};

@Controller('public-class')
@SetMetadata(STYNX_PUBLIC_ROUTE, true)
class PublicController {
  @Get()
  open(): string {
    return 'ok';
  }

  @Get('override')
  @SetMetadata(STYNX_PUBLIC_ROUTE, false)
  closed(): string {
    return 'closed';
  }
}

@Controller('mixed')
class MixedController {
  @Get('public')
  @SetMetadata(STYNX_PUBLIC_ROUTE, true)
  open(): string {
    return 'ok';
  }

  @Get('private')
  closed(): string {
    return 'closed';
  }
}

function context(
  request: Record<string, unknown>,
  handler: (...args: unknown[]) => unknown,
  controller: (...args: unknown[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function verifier(impl: () => Promise<unknown>) {
  return { verifyAuthorizationHeader: vi.fn(impl) };
}

describe('AuthContextGuard @Public() (STYNX_PUBLIC_ROUTE)', () => {
  it.each([
    ['a Reflector', () => new Reflector()],
    ['no Reflector (raw metadata fallback)', () => undefined],
  ])('skips authentication for a public handler with %s', async (_label, reflectorFactory) => {
    const tokenVerifier = verifier(async () => {
      throw new Error('must not verify');
    });
    const guard = new AuthContextGuard(
      tokenVerifier as never,
      undefined,
      undefined,
      undefined,
      reflectorFactory() as never,
    );
    const request: Record<string, unknown> = { headers: {} };
    Reflect.set(request, STYNX_VERIFIED_TENANT_ID, 'stale-tenant');

    await expect(
      guard.canActivate(context(request, MixedController.prototype.open, MixedController)),
    ).resolves.toBe(true);

    expect(tokenVerifier.verifyAuthorizationHeader).toHaveBeenCalledTimes(0);
    expect(request).not.toHaveProperty('principal');
    expect(request).not.toHaveProperty('user');
    expect(request).not.toHaveProperty('tenantId');
    expect(Reflect.get(request, STYNX_VERIFIED_TENANT_ID)).toBe(undefined);
  });

  it.each([
    ['a Reflector', () => new Reflector()],
    ['no Reflector (raw metadata fallback)', () => undefined],
  ])(
    'skips authentication for every handler of a public controller with %s',
    async (_label, reflectorFactory) => {
      const tokenVerifier = verifier(async () => null);
      const guard = new AuthContextGuard(
        tokenVerifier as never,
        undefined,
        undefined,
        undefined,
        reflectorFactory() as never,
      );

      await expect(
        guard.canActivate(
          context({ headers: {} }, PublicController.prototype.open, PublicController),
        ),
      ).resolves.toBe(true);
      expect(tokenVerifier.verifyAuthorizationHeader).toHaveBeenCalledTimes(0);
    },
  );

  it.each([
    ['a Reflector', () => new Reflector()],
    ['no Reflector (raw metadata fallback)', () => undefined],
  ])(
    'lets a handler-level false override a public controller with %s',
    async (_label, reflectorFactory) => {
      const tokenVerifier = verifier(async () => null);
      const guard = new AuthContextGuard(
        tokenVerifier as never,
        undefined,
        undefined,
        undefined,
        reflectorFactory() as never,
      );

      await expect(
        guard.canActivate(
          context({ headers: {} }, PublicController.prototype.closed, PublicController),
        ),
      ).rejects.toThrow('Token verification returned no principal');
      expect(tokenVerifier.verifyAuthorizationHeader).toHaveBeenCalledTimes(1);
    },
  );

  it('still authenticates an unmarked handler', async () => {
    const tokenVerifier = verifier(async () => ({ principal: PRINCIPAL }));
    const guard = new AuthContextGuard(
      tokenVerifier as never,
      undefined,
      undefined,
      undefined,
      new Reflector(),
    );
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer good' } };

    await expect(
      guard.canActivate(context(request, MixedController.prototype.closed, MixedController)),
    ).resolves.toBe(true);

    expect(tokenVerifier.verifyAuthorizationHeader).toHaveBeenCalledWith('Bearer good');
    expect(request.principal).toEqual(PRINCIPAL);
    expect(request.tenantId).toBe('t-1');
  });

  it('keeps the public-tenant branch ahead of the plain public branch when both markers are present', async () => {
    const reflector = {
      getAllAndOverride: vi.fn((token: symbol) =>
        token === STYNX_PUBLIC_TENANT_ROUTE || token === STYNX_PUBLIC_ROUTE ? true : undefined,
      ),
    };
    const guard = new AuthContextGuard(
      verifier(async () => null) as never,
      undefined,
      undefined,
      undefined,
      reflector as never,
    );
    const request: Record<string, unknown> = { headers: {} };

    await expect(
      guard.canActivate(context(request, MixedController.prototype.open, MixedController)),
    ).resolves.toBe(true);

    expect(request.publicTenantRoute).toBe(true);
    expect(reflector.getAllAndOverride.mock.calls.map(([token]) => token)).toEqual([
      STYNX_PUBLIC_TENANT_ROUTE,
    ]);
  });
});

describe('AuthContextGuard InvalidCredentialError mapping', () => {
  function protectedContext(request: Record<string, unknown>): ExecutionContext {
    return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  }

  it('maps InvalidCredentialError from the verifier to a 401 UnauthorizedException', async () => {
    const guard = new AuthContextGuard(
      verifier(async () => {
        throw new InvalidCredentialError('bad signature');
      }) as never,
    );
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer forged' } };

    const outcome = guard.canActivate(protectedContext(request));

    await expect(outcome).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(outcome).rejects.toThrow('Invalid bearer token');
    const error = await outcome.catch((caught: unknown) => caught as UnauthorizedException);
    expect(error.getStatus()).toBe(401);
    expect(JSON.stringify(error.getResponse())).not.toContain('bad signature');
    expect(request).not.toHaveProperty('principal');
  });

  it('rethrows other verifier errors unchanged', async () => {
    const infrastructure = new Error('JWKS unavailable');
    const guard = new AuthContextGuard(
      verifier(async () => {
        throw infrastructure;
      }) as never,
    );

    await expect(
      guard.canActivate(protectedContext({ headers: { authorization: 'Bearer any' } })),
    ).rejects.toBe(infrastructure);
  });
});
