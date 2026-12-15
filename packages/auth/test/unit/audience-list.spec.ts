// G2: a Cognito (or STYNX) audience may be a list; a token whose `aud` names any
// listed audience is accepted, one naming none is refused, and the string form
// keeps its historical semantics.
import type { ModuleRef } from '@nestjs/core';
import { InvalidCredentialError } from '@stynx-nyx/contracts';
import { CognitoJwtValidator, joseLoader } from '../../src/cognito-jwt.validator.js';
import { CognitoTokenVerifier } from '../../src/cognito-token-verifier.js';
import { StynxJwtValidator } from '../../src/stynx-jwt.validator.js';
import { resolveAuthOptions } from '../../src/types.js';
import { acceptedAudiences, audienceClaimMatches } from '../../src/utils.js';

type Jose = typeof import('jose');

async function keyMaterial() {
  const jose: Jose = await import('jose');
  const { privateKey, publicKey } = await jose.generateKeyPair('RS256');
  const jwk = { ...(await jose.exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  return { jose, privateKey, jwk };
}

async function sign(
  material: Awaited<ReturnType<typeof keyMaterial>>,
  issuer: string,
  aud: string | string[] | undefined,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const builder = new material.jose.SignJWT({
    sub: 'user-1',
    sid: 'sid-1',
    tenant_id: 'tenant-1',
    token_use: 'access',
    ...extra,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(issuer)
    .setExpirationTime('1h');
  if (aud !== undefined) builder.setAudience(aud);
  return builder.sign(material.privateKey);
}

describe('audience lists', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalises configured audiences and refuses an empty list or blank entry', () => {
    expect(acceptedAudiences(undefined)).toBe(undefined);
    expect(acceptedAudiences('')).toBe(undefined);
    expect(acceptedAudiences('web')).toEqual(['web']);
    expect(acceptedAudiences(['web', 'mobile'])).toEqual(['web', 'mobile']);
    expect(() => acceptedAudiences([])).toThrow(
      'audience must be a non-empty string or a non-empty list of non-empty strings',
    );
    expect(() => acceptedAudiences(['web', ''], 'cognito.audience')).toThrow(
      'cognito.audience must be a non-empty string or a non-empty list of non-empty strings',
    );
    expect(() => acceptedAudiences(['web', 7 as unknown as string])).toThrow();
  });

  it('matches a string or list aud claim against the accepted audiences', () => {
    expect(audienceClaimMatches('web', ['web', 'mobile'])).toBe(true);
    expect(audienceClaimMatches(['other', 'mobile'], ['web', 'mobile'])).toBe(true);
    expect(audienceClaimMatches('other', ['web', 'mobile'])).toBe(false);
    expect(audienceClaimMatches(['other', 3], ['web', 'mobile'])).toBe(false);
    expect(audienceClaimMatches(undefined, ['web'])).toBe(false);
  });

  it('resolveAuthOptions keeps a list audience and refuses an empty one', () => {
    const resolved = resolveAuthOptions({
      cognito: { issuer: 'https://cognito.test', audience: ['web', 'mobile'] },
      stynx: { issuer: 'https://stynx.test', audience: ['api', 'admin'] },
    });
    expect(resolved.cognito?.audience).toEqual(['web', 'mobile']);
    expect(resolved.stynx.audience).toEqual(['api', 'admin']);
    expect(() =>
      resolveAuthOptions({ cognito: { issuer: 'https://cognito.test', audience: [] } }),
    ).toThrow('cognito.audience must be');
    expect(() =>
      resolveAuthOptions({ stynx: { issuer: 'https://stynx.test', audience: [''] } }),
    ).toThrow('stynx.audience must be');
  });

  it('CognitoJwtValidator accepts a token for any listed audience and refuses one for none', async () => {
    const material = await keyMaterial();
    const jwks = material.jose.createLocalJWKSet({ keys: [material.jwk] });
    vi.spyOn(joseLoader, 'load').mockResolvedValue({
      ...material.jose,
      createRemoteJWKSet: vi.fn(() => jwks),
    } as never);
    const issuer = 'https://cognito.test/pool';
    const validator = new CognitoJwtValidator({
      cognito: { issuer, audience: ['web-client', 'mobile-client'] },
      stynx: { issuer: 'https://stynx.test' },
      permissions: { dbFallbackOnRedisDown: true },
    });

    await expect(
      validator.validateAccessToken(await sign(material, issuer, 'mobile-client')),
    ).resolves.toMatchObject({ sub: 'user-1' });
    await expect(
      validator.validateAccessToken(await sign(material, issuer, ['other', 'web-client'])),
    ).resolves.toMatchObject({ sub: 'user-1' });
    await expect(
      validator.validateAccessToken(await sign(material, issuer, 'other-client')),
    ).rejects.toThrow();

    const single = new CognitoJwtValidator({
      cognito: { issuer, audience: 'web-client' },
      stynx: { issuer: 'https://stynx.test' },
      permissions: { dbFallbackOnRedisDown: true },
    });
    await expect(
      single.validateAccessToken(await sign(material, issuer, 'web-client')),
    ).resolves.toMatchObject({ sub: 'user-1' });
    await expect(
      single.validateAccessToken(await sign(material, issuer, 'mobile-client')),
    ).rejects.toThrow();
  });

  it('CognitoTokenVerifier matches aud, client_id or azp against any listed audience', () => {
    const verifier = new CognitoTokenVerifier({
      issuer: 'https://i',
      audience: ['web-client', 'mobile-client'],
    }) as unknown as { assertAudience(payload: Record<string, unknown>): void };

    expect(() => verifier.assertAudience({ aud: 'mobile-client' })).not.toThrow();
    expect(() => verifier.assertAudience({ aud: ['other', 'web-client'] })).not.toThrow();
    expect(() => verifier.assertAudience({ client_id: 'mobile-client' })).not.toThrow();
    expect(() => verifier.assertAudience({ azp: 'web-client' })).not.toThrow();
    expect(() => verifier.assertAudience({ aud: 'other', client_id: 'x', azp: 'y' })).toThrow(
      'Token audience mismatch',
    );
    expect(() => verifier.assertAudience({})).toThrow(InvalidCredentialError);
    expect(() => new CognitoTokenVerifier({ issuer: 'https://i', audience: [] })).toThrow(
      'audience must be',
    );
  });

  it('StynxJwtValidator accepts any listed audience and keeps exact string semantics', async () => {
    const material = await keyMaterial();
    const issuer = 'https://stynx.test';
    const signing = { getJwks: async () => ({ keys: [material.jwk] }) };
    const moduleRef = { get: vi.fn(() => signing) } as unknown as ModuleRef;
    const listed = new StynxJwtValidator(moduleRef, {
      stynx: { issuer, audience: ['api', 'admin'] },
      permissions: { dbFallbackOnRedisDown: true },
    });

    await expect(listed.validate(await sign(material, issuer, 'admin'))).resolves.toMatchObject({
      sub: 'user-1',
    });
    await expect(
      listed.validate(await sign(material, issuer, ['other', 'api'])),
    ).resolves.toMatchObject({ sub: 'user-1' });
    await expect(listed.validate(await sign(material, issuer, 'other'))).rejects.toThrow(
      'STYNX token audience mismatch',
    );
    await expect(listed.validate(await sign(material, issuer, undefined))).rejects.toBeInstanceOf(
      InvalidCredentialError,
    );

    const single = new StynxJwtValidator(moduleRef, {
      stynx: { issuer, audience: 'api' },
      permissions: { dbFallbackOnRedisDown: true },
    });
    await expect(single.validate(await sign(material, issuer, 'api'))).resolves.toMatchObject({
      sub: 'user-1',
    });
    // The string form is unchanged: an aud list is compared as a whole, not searched.
    await expect(single.validate(await sign(material, issuer, ['api']))).rejects.toThrow(
      'STYNX token audience mismatch',
    );
  });
});
