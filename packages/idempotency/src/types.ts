import type { RequestLike } from './request-context.js';

export interface IdempotentMetadata {
  transactional?: boolean;
  headerName?: string;
  ttlMs?: number;
}

export interface IdempotencyDecisionContext {
  request: RequestLike;
  compositeKey: string;
  headerName: string;
  headerValue: string;
  requestFingerprint: string;
  tenantId?: string;
  userId?: string;
  routeKey: string;
  ttlMs: number;
}

export interface IdempotencyStoredEntry {
  requestFingerprint: string;
  statusCode: number | null;
  body: unknown;
  headers: Record<string, string>;
  expiresAt: number;
  status: 'pending' | 'completed';
}

export interface IdempotencyStore {
  lookup(context: IdempotencyDecisionContext): Promise<IdempotencyStoredEntry | null>;
  reserve(context: IdempotencyDecisionContext): Promise<boolean>;
  persistResponse(
    context: IdempotencyDecisionContext,
    statusCode: number,
    body: unknown,
    headers?: Record<string, string>,
  ): Promise<boolean>;
  clearReservation(context: IdempotencyDecisionContext): Promise<void>;
}

export interface IdempotencyBackend {
  get(context: IdempotencyDecisionContext): Promise<IdempotencyStoredEntry | null>;
  set(context: IdempotencyDecisionContext, entry: IdempotencyStoredEntry): Promise<void>;
  acquireLock(context: IdempotencyDecisionContext, token: string): Promise<boolean>;
  releaseLock(context: IdempotencyDecisionContext, token: string): Promise<void>;
  isLocked(context: IdempotencyDecisionContext): Promise<boolean>;
}

export interface IdempotencyInterceptorOptions {
  defaultHeaderName?: string;
  replayKeyHeaderName?: string;
  replayMarkerHeaderName?: string;
  ttlMs?: number;
  redis?: {
    url: string;
    keyPrefix?: string;
  };
  durableStrict?: boolean;
  waitAttempts?: number;
  waitIntervalMs?: number;
  /**
   * Decides whether a completed response with the given status code is stored
   * and replayed for the key TTL. When it returns false, nothing is stored and
   * the durable reservation is cleared, so a retry with the same key executes
   * again. Takes precedence over `persistClientErrors`.
   * Default: `(statusCode) => statusCode < 500`.
   */
  replayableStatus?: IdempotencyReplayableStatusPredicate;
  /**
   * When false, 4xx responses (success path and `HttpException`) are not
   * stored, so a corrected retry with the same key executes. Ignored when
   * `replayableStatus` is set. Default: true.
   */
  persistClientErrors?: boolean;
  /**
   * HTTP status thrown when a key is reused with a different request
   * fingerprint: 422 (`UnprocessableEntityException`) or 409
   * (`ConflictException`). The message is `IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY`
   * in both cases. Default: 422.
   */
  fingerprintMismatchStatus?: IdempotencyFingerprintMismatchStatus;
  /**
   * Consumer error code added as `code` to the fingerprint-mismatch response
   * body (for example `TEAT.IDEMPOTENCY_REPLAY`), next to Nest's `statusCode`,
   * `message` (still `IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY`) and `error`. This
   * matches the `code` field of the `StynxError` envelope. Default: no `code`
   * field, the body is unchanged.
   */
  fingerprintMismatchCode?: string;
}

/** Predicate deciding whether a response status code is stored and replayed. */
export type IdempotencyReplayableStatusPredicate = (statusCode: number) => boolean;

/** HTTP status used when an idempotency key is reused with a different body. */
export type IdempotencyFingerprintMismatchStatus = 409 | 422;

export interface IdempotencyMetricsSink {
  incrementReplay(): void;
}

export interface IdempotencySqlExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: ReadonlyArray<unknown>,
  ): Promise<{ rows: T[]; rowCount?: number } | T[]>;
}
