import { URL } from 'node:url';
// C-4 F-19: jose@6 is ESM-only; TS1479 fires for adopters whose tsconfig
// depth > 2 (reference-api at 2 levels typechecks without this; domain/
// demo-bookmark/api at 3 levels does not, despite identical resolved
// tsconfigs). @ts-ignore (not @ts-expect-error) because the error doesn't
// fire for shallower projects — TS would complain about an unused expect-
// error there. Type-only import so this is purely a typecheck-time
// annotation; emits nothing at runtime.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import type { JWTPayload, JWTVerifyGetKey } from 'jose';
import { acceptedAudiences, audienceClaimMatches } from './utils.js';
import { InvalidCredentialError, type AuthVerificationResult, type Principal, type TokenVerifier } from '@stynx-nyx/contracts';

const INVALID_TOKEN_CODES = new Set(['ERR_JWT_CLAIM_VALIDATION_FAILED', 'ERR_JWT_EXPIRED', 'ERR_JWT_INVALID', 'ERR_JWS_INVALID', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED', 'ERR_JOSE_ALG_NOT_ALLOWED']);

export interface CognitoTokenVerifierOptions {
  issuer: string;
  /** Accepted `aud`/`client_id`/`azp` value, or a list of which any one is accepted. */
  audience?: string | readonly string[];
  jwksUri?: string;
  enforceTokenUse?: 'id' | 'access';
  roleClaims?: string[];
  permissionClaims?: string[];
  tenantClaims?: string[];
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0);
}

function getClaim(payload: JWTPayload, key: string): unknown {
  return (payload as Record<string, unknown>)[key];
}

export class CognitoTokenVerifier implements TokenVerifier {
  private readonly jwksUri: string;
  private readonly roleClaims: string[];
  private readonly permissionClaims: string[];
  private readonly tenantClaims: string[];
  private readonly audiences: readonly string[] | undefined;
  private jwks: JWTVerifyGetKey | null = null;

  constructor(private readonly options: CognitoTokenVerifierOptions) {
    this.jwksUri = options.jwksUri ?? `${options.issuer}/.well-known/jwks.json`;
    this.audiences = acceptedAudiences(options.audience);
    this.roleClaims = options.roleClaims ?? ['cognito:groups', 'roles'];
    this.permissionClaims = options.permissionClaims ?? ['permissions'];
    this.tenantClaims = options.tenantClaims ?? ['tenants', 'custom:tenant_id', 'https://stynx.dev/tenant'];
  }

  async verifyAuthorizationHeader(value: string | string[] | undefined): Promise<AuthVerificationResult> {
    const authorization = Array.isArray(value) ? value[0] : value;
    if (!authorization?.startsWith('Bearer ')) {
      throw new InvalidCredentialError('Missing bearer token');
    }

    const token = authorization.slice('Bearer '.length).trim();
    const { jwtVerify } = await import('jose');
    const jwks = await this.resolveJwks();
    let verification: Awaited<ReturnType<typeof jwtVerify>>;
    try {
      verification = await jwtVerify(token, jwks, { issuer: this.options.issuer });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && INVALID_TOKEN_CODES.has(String(error.code))) {
        throw new InvalidCredentialError(error instanceof Error ? error.message : 'Invalid bearer token');
      }
      throw error;
    }
    const payload = verification.payload;

    this.assertAudience(payload);
    this.assertTokenUse(payload);

    const username = this.readString(payload, 'cognito:username') ?? this.readString(payload, 'username');
    const email = this.readString(payload, 'email');

    const principal: Principal = {
      id: this.resolvePrincipalId(payload),
      roles: this.resolveClaims(payload, this.roleClaims),
      permissions: this.resolveClaims(payload, this.permissionClaims),
      tenants: this.resolveClaims(payload, this.tenantClaims),
      claims: payload as Record<string, unknown>,
      ...(username ? { username } : {}),
      ...(email ? { email } : {}),
    };

    const issuedAt = typeof payload.iat === 'number' ? payload.iat : undefined;
    const expiresAt = typeof payload.exp === 'number' ? payload.exp : undefined;
    const tokenUse = this.readString(payload, 'token_use');

    return {
      principal,
      token,
      ...(typeof issuedAt === 'number' ? { issuedAt } : {}),
      ...(typeof expiresAt === 'number' ? { expiresAt } : {}),
      ...(tokenUse ? { tokenUse } : {}),
    };
  }

  private resolvePrincipalId(payload: JWTPayload): string {
    const candidate = payload.sub ?? this.readString(payload, 'cognito:username') ?? this.readString(payload, 'username');
    if (!candidate) {
      throw new InvalidCredentialError('Token missing principal identifier');
    }
    return candidate;
  }

  private resolveClaims(payload: JWTPayload, claimKeys: string[]): string[] {
    const values = claimKeys.flatMap((key) => {
      const claim = getClaim(payload, key);
      if (typeof claim === 'string' && claim.trim().length > 0) {
        return [claim];
      }
      return toStringArray(claim);
    });

    return [...new Set(values.map((v) => v.trim().toLowerCase()).filter(Boolean))];
  }

  private readString(payload: JWTPayload, key: string): string | null {
    const value = getClaim(payload, key);
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private assertAudience(payload: JWTPayload): void {
    const expected = this.audiences;
    if (!expected) return;

    const clientId = this.readString(payload, 'client_id');
    const azp = this.readString(payload, 'azp');

    const matches =
      audienceClaimMatches(payload.aud, expected) ||
      (clientId !== null && expected.includes(clientId)) ||
      (azp !== null && expected.includes(azp));

    if (!matches) {
      throw new InvalidCredentialError('Token audience mismatch');
    }
  }

  private assertTokenUse(payload: JWTPayload): void {
    if (!this.options.enforceTokenUse) return;
    const tokenUse = this.readString(payload, 'token_use');
    if (tokenUse !== this.options.enforceTokenUse) {
      throw new InvalidCredentialError('Token use mismatch');
    }
  }

  private async resolveJwks(): Promise<JWTVerifyGetKey> {
    if (!this.jwks) {
      const { createRemoteJWKSet } = await import('jose');
      this.jwks = createRemoteJWKSet(new URL(this.jwksUri));
    }
    return this.jwks;
  }
}
