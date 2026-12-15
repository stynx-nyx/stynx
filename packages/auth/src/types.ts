import type { Principal } from '@stynx-nyx/contracts';
import type { TenantDirectory } from './tenant-directory.js';
import { acceptedAudiences } from './utils.js';

export interface StynxAuthModuleOptions {
  cognito?: {
    issuer: string;
    /** Accepted `aud` value, or a list of which any one is accepted (for example several app clients). */
    audience?: string | readonly string[];
    jwksUri?: string;
  };
  stynx?: {
    issuer: string;
    /** Accepted `aud` value, or a list of which any one is accepted (for example several app clients). */
    audience?: string | readonly string[];
    jwksUri?: string;
  };
  redis?: {
    url: string;
    keyPrefix?: string;
    invalidateChannel?: string;
  };
  permissions?: {
    dbFallbackOnRedisDown?: boolean;
    driftResyncIntervalMs?: number;
  };
  /**
   * Tenant existence check of `StynxAuthGuard` (stynx-nyx/stynx#428). Omitted:
   * `tenancy.tenants` through `@stynx-nyx/data`'s `Database` when it is
   * available, otherwise no check. A custom directory replaces it; `null`
   * turns the check off.
   */
  tenantDirectory?: TenantDirectory | null;
}

export interface ResolvedStynxAuthModuleOptions {
  cognito?: {
    issuer: string;
    /** Accepted `aud` value, or a list of which any one is accepted (for example several app clients). */
    audience?: string | readonly string[];
    jwksUri?: string;
  };
  stynx: {
    issuer: string;
    /** Accepted `aud` value, or a list of which any one is accepted (for example several app clients). */
    audience?: string | readonly string[];
    jwksUri?: string;
  };
  redis?: {
    url: string;
    keyPrefix: string;
    invalidateChannel: string;
  };
  permissions: {
    dbFallbackOnRedisDown: boolean;
    driftResyncIntervalMs?: number;
  };
}

export interface CognitoAccessTokenClaims {
  sub: string;
  email?: string;
  username?: string;
  tokenUse?: string;
  claims: Record<string, unknown>;
}

export interface StynxAccessTokenClaims {
  sub: string;
  sid: string;
  tenantId: string;
  permsHash?: string;
  /** Verified `perms` claim: the permission keys this token authorizes (S-12). */
  permissions?: string[];
  /** Verified `roles` claim: the role keys this token carries (S-12). */
  roles?: string[];
  cognitoSub?: string;
  issuedAt?: number;
  expiresAt?: number;
  claims: Record<string, unknown>;
}

export interface PermissionCacheRecord {
  sid: string;
  userId: string;
  tenantId: string;
  membershipId: string;
  permissions: string[];
  hash: string;
  generation: number;
  computedAt: number;
}

export interface PermissionCacheBackend {
  get(sid: string): Promise<PermissionCacheRecord | null>;
  set(record: PermissionCacheRecord, ttlSeconds: number): Promise<void>;
  delete(sid: string): Promise<void>;
  invalidateScope(message: string): Promise<void>;
  subscribe(onMessage: (message: string) => Promise<void>): Promise<void>;
  publish(message: string): Promise<void>;
  close(): Promise<void>;
}

export interface HashProbeState {
  hash: string | null;
  generation: number;
}

export interface RequestLike {
  headers: Record<string, unknown>;
  body?: unknown;
  principal?: Principal;
  user?: unknown;
  actor?: unknown;
  tenantId?: string;
  stynxClaims?: StynxAccessTokenClaims;
  stynxReadonly?: boolean;
  res?: unknown;
  response?: unknown;
}

export function resolveAuthOptions(
  options: StynxAuthModuleOptions,
): ResolvedStynxAuthModuleOptions {
  acceptedAudiences(options.cognito?.audience, 'cognito.audience');
  acceptedAudiences(options.stynx?.audience, 'stynx.audience');
  return {
    ...(options.cognito ? { cognito: options.cognito } : {}),
    stynx: {
      issuer: options.stynx?.issuer ?? 'https://stynx.local',
      ...(options.stynx?.audience ? { audience: options.stynx.audience } : {}),
      ...(options.stynx?.jwksUri ? { jwksUri: options.stynx.jwksUri } : {}),
    },
    ...(options.redis
      ? {
          redis: {
            url: options.redis.url,
            keyPrefix: options.redis.keyPrefix ?? 'stynx:auth',
            invalidateChannel: options.redis.invalidateChannel ?? 'perms:invalidate',
          },
        }
      : {}),
    permissions: {
      dbFallbackOnRedisDown: options.permissions?.dbFallbackOnRedisDown ?? true,
      ...(options.permissions?.driftResyncIntervalMs !== undefined
        ? { driftResyncIntervalMs: options.permissions.driftResyncIntervalMs }
        : {}),
    },
  };
}
