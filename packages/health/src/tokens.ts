export interface StynxHealthIndicatorResult {
  status: 'up' | 'down';
  details?: Record<string, unknown>;
}

export interface StynxHealthIndicator {
  name: string;
  check(): Promise<StynxHealthIndicatorResult>;
}

/**
 * What a failing `/readyz` (503) returns in its body.
 *
 * - `'expose'` (default): the full readiness result, including per-dependency
 *   `info`, `error` and `details` entries with their error messages.
 * - `'omit'`: the fixed body `{ "status": "error" }`. Use it whenever `/readyz`
 *   is reachable by unauthenticated callers (it is marked public), so
 *   dependency error details do not leak.
 */
export type StynxReadinessDetailsMode = 'expose' | 'omit';

export interface StynxHealthModuleOptions {
  metricsIpAllowlist?: string[];
  infoFlagEnvVar?: string;
  appInfo?: Record<string, unknown>;
  pgCheck?: () => Promise<void>;
  redisCheck?: () => Promise<void>;
  jwksCheck?: () => Promise<void>;
  s3Check?: () => Promise<void>;
  /** Body of a failing `/readyz` response. Defaults to `'expose'`. */
  readinessDetails?: StynxReadinessDetailsMode;
}

export const STYNX_HEALTH_OPTIONS = Symbol('STYNX_HEALTH_OPTIONS');
export const STYNX_HEALTH_INDICATORS = Symbol('STYNX_HEALTH_INDICATORS');
