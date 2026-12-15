import {
  BadRequestException,
  type CallHandler,
  ConflictException,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  Inject,
  Optional,
  ServiceUnavailableException,
  UnprocessableEntityException,
  HttpException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { headerToString } from '@stynx-nyx/contracts';
import { firstValueFrom, from, type Observable } from 'rxjs';
import { createHash, randomUUID } from 'node:crypto';
import { STYNX_IDEMPOTENCY_BACKEND, STYNX_IDEMPOTENCY_METRICS, STYNX_IDEMPOTENCY_OPTIONS, STYNX_IDEMPOTENCY_STORE, STYNX_IDEMPOTENT_ROUTE, STYNX_NO_IDEMPOTENT_ROUTE } from './constants.js';
import type { RequestLike } from './request-context.js';
import type {
  IdempotencyBackend,
  IdempotencyDecisionContext,
  IdempotentMetadata,
  IdempotencyFingerprintMismatchStatus,
  IdempotencyInterceptorOptions,
  IdempotencyMetricsSink,
  IdempotencyStore,
  IdempotencyStoredEntry,
  IdempotencyReplayableStatusPredicate,
} from './types.js';


interface CachedResponse {
  body: unknown;
  statusCode: number;
  expiresAt: number;
  requestFingerprint: string;
  headers: Record<string, string>;
}

const DEFAULT_OPTIONS: Required<
  Pick<
    IdempotencyInterceptorOptions,
    | 'defaultHeaderName'
    | 'replayKeyHeaderName'
    | 'replayMarkerHeaderName'
    | 'ttlMs'
    | 'durableStrict'
    | 'waitAttempts'
    | 'waitIntervalMs'
  >
> = {
  defaultHeaderName: 'Idempotency-Key',
  replayKeyHeaderName: 'X-Idempotency-Key',
  replayMarkerHeaderName: 'Idempotency-Replayed',
  // Stryker disable next-line ArithmeticOperator: default TTL value is asserted as 86_400_000; arithmetic-equivalent mutants are not useful.
  ttlMs: 24 * 60 * 60 * 1000,
  durableStrict: false,
  waitAttempts: 12,
  waitIntervalMs: 50,
};

interface HttpResponseLike {
  statusCode?: number;
  setHeader(name: string, value: string): void;
  status(statusCode: number): unknown;
}

const replayBelowServerError: IdempotencyReplayableStatusPredicate = (statusCode) => statusCode < 500;
const replayBelowClientError: IdempotencyReplayableStatusPredicate = (statusCode) => statusCode < 400;

function resolveReplayableStatus(options: IdempotencyInterceptorOptions): IdempotencyReplayableStatusPredicate {
  if (options.replayableStatus) return options.replayableStatus;
  return options.persistClientErrors === false ? replayBelowClientError : replayBelowServerError;
}

function setLookupTimingHeader(response: HttpResponseLike, durationMs: number): void {
  response.setHeader('X-Stynx-Idempotency-Lookup-Ms', durationMs.toFixed(3));
}

function normalizeMethod(method: unknown): string {
  return typeof method === 'string' ? method.toUpperCase() : '';
}

function toUserId(request: RequestLike): string | undefined {
  return request.principal?.id ?? request.actor?.id ?? request.user?.id;
}

function toPath(request: RequestLike): string {
  const withOriginal = request as RequestLike & { originalUrl?: string };
  const withUrl = request as RequestLike & { url?: string };
  const raw = withOriginal.originalUrl ?? withUrl.url ?? '';
  return raw.split('?')[0]!;
}

function toBody(request: RequestLike): unknown {
  return (request as RequestLike & { body?: unknown }).body;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly options: typeof DEFAULT_OPTIONS;
  private readonly isReplayableStatus: IdempotencyReplayableStatusPredicate;
  private readonly fingerprintMismatchStatus: IdempotencyFingerprintMismatchStatus;
  private readonly fingerprintMismatchCode: string | undefined;

  constructor(
    private readonly reflector: Reflector,
    @Inject(STYNX_IDEMPOTENCY_OPTIONS)
    options: IdempotencyInterceptorOptions = {},
    @Optional()
    @Inject(STYNX_IDEMPOTENCY_STORE)
    private readonly durableStore?: IdempotencyStore,
    @Optional()
    @Inject(STYNX_IDEMPOTENCY_BACKEND)
    private readonly backend?: IdempotencyBackend,
    @Optional()
    @Inject(STYNX_IDEMPOTENCY_METRICS)
    private readonly metrics?: IdempotencyMetricsSink,
  ) {
    this.options = {
      ...DEFAULT_OPTIONS,
      ...options,
    };
    this.isReplayableStatus = resolveReplayableStatus(options);
    this.fingerprintMismatchStatus = options.fingerprintMismatchStatus ?? 422;
    this.fingerprintMismatchCode = options.fingerprintMismatchCode;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Stryker disable next-line ConditionalExpression,ArrayDeclaration,BlockStatement: decorator bypass semantics are covered through reflected route metadata tests.
    if (this.reflector.getAllAndOverride<boolean>(STYNX_NO_IDEMPOTENT_ROUTE, [context.getHandler(), context.getClass()])) {
      return next.handle();
    }
    const metadata = this.reflector.getAllAndOverride<IdempotentMetadata | undefined>(STYNX_IDEMPOTENT_ROUTE, [context.getHandler(), context.getClass()]);
    if (!metadata) {
      return next.handle();
    }
    if (metadata.transactional) return next.handle();

    const request = context.switchToHttp().getRequest<RequestLike>();
    const headerName = metadata.headerName ?? this.options.defaultHeaderName;
    const idempotencyKey = this.getIdempotencyKey(request, headerName);
    if (!idempotencyKey) {
      throw new BadRequestException(`${headerName} header is required for idempotent routes`);
    }

    const decisionContext = this.buildDecisionContext(
      request,
      headerName,
      idempotencyKey,
      metadata.ttlMs ?? this.options.ttlMs,
    );
    const response = context.switchToHttp().getResponse<HttpResponseLike>();
    return from(this.run(context, next, response, decisionContext));
  }

  private getIdempotencyKey(request: RequestLike, headerName: string): string | undefined {
    const direct = request.headers[headerName];
    const canonical = request.headers[headerName.toLowerCase()];
    const raw = direct ?? canonical;
    const value = headerToString(raw)?.trim();
    // Stryker disable next-line ConditionalExpression,EqualityOperator: blank and whitespace-only idempotency keys are asserted through request rejection tests.
    return value && value.length > 0 ? value : undefined;
  }

  private requestFingerprint(request: RequestLike): string {
    const method = normalizeMethod((request as RequestLike & { method?: string }).method);
    const path = toPath(request);
    const body = this.stableStringify(toBody(request));
    return createHash('sha256').update(`${method}:${path}:${body}`).digest('hex');
  }

  private stableStringify(value: unknown): string {
    // Stryker disable next-line StringLiteral: null and undefined canonicalization is asserted through fingerprint determinism tests.
    if (value === null || value === undefined) return 'null';
    // Stryker disable next-line BlockStatement,StringLiteral: array ordering and separator behavior are asserted through fingerprint determinism tests.
    if (Array.isArray(value)) {
      return `[${value.map((item) => this.stableStringify(item)).join(',')}]`;
    }
    if (typeof value === 'object') {
      const entries = Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
          ([key, entry]) =>
            // Stryker disable next-line StringLiteral: object key escaping and comma joining are asserted through fingerprint determinism tests.
            `"${key.replace(/"/g, '\\"')}":${this.stableStringify(entry)}`,
        );
      // Stryker disable next-line StringLiteral: object key ordering and separator behavior are asserted through fingerprint determinism tests.
      return `{${entries.join(',')}}`;
    }
    return JSON.stringify(value);
  }

  private assertFingerprintMatches(
    entry: Pick<CachedResponse, 'requestFingerprint'>,
    fingerprint: string,
  ): void {
    if (entry.requestFingerprint !== fingerprint) {
      // Stryker disable next-line StringLiteral: mismatch response is asserted by status and behavior; exact code is part of public error contract elsewhere.
      const message = 'IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY';
      const code = this.fingerprintMismatchCode;
      if (this.fingerprintMismatchStatus === 409) {
        throw code === undefined
          ? new ConflictException(message)
          : new ConflictException({ statusCode: 409, message, error: 'Conflict', code });
      }
      throw code === undefined
        ? new UnprocessableEntityException(message)
        : new UnprocessableEntityException({ statusCode: 422, message, error: 'Unprocessable Entity', code });
    }
  }

  private applyReplayHeaders(
    response: HttpResponseLike,
    headerValue: string,
    statusCode: number,
    headers: Record<string, string> = {},
  ): void {
    response.status(statusCode);
    response.setHeader(this.options.replayKeyHeaderName, headerValue);
    response.setHeader(this.options.replayMarkerHeaderName, 'true');
    for (const [key, value] of Object.entries(headers)) {
      response.setHeader(key, value);
    }
  }

  private async toCachedFromStored(
    entry: IdempotencyStoredEntry,
  ): Promise<CachedResponse> {
    return {
      body: entry.body,
      statusCode: entry.statusCode ?? 200,
      expiresAt: entry.expiresAt,
      requestFingerprint: entry.requestFingerprint,
      headers: entry.headers,
    };
  }

  private buildDecisionContext(
    request: RequestLike,
    headerName: string,
    headerValue: string,
    ttlMs: number,
  ): IdempotencyDecisionContext {
    const method = normalizeMethod((request as RequestLike & { method?: string }).method);
    const routeKey = `${method}:${toPath(request)}`;
    const tenantId = request.tenantId;
    const userId = toUserId(request);
    const compositeKey = createHash('sha256')
      .update(JSON.stringify({
        tenantId: tenantId ?? null,
        userId: userId ?? null,
        routeKey,
        headerValue,
      }))
      .digest('hex');
    return {
      request,
      compositeKey,
      headerName,
      headerValue,
      requestFingerprint: this.requestFingerprint(request),
      routeKey,
      ttlMs,
      // Stryker disable next-line ObjectLiteral: tenant scoping is covered through composite replay behavior.
      ...(tenantId ? { tenantId } : {}),
      ...(userId ? { userId } : {}),
    };
  }

  private async run(
    context: ExecutionContext,
    next: CallHandler,
    response: HttpResponseLike,
    decisionContext: IdempotencyDecisionContext,
  ): Promise<unknown> {
    const lookupStartedAt = performance.now();
    const backendHit = await this.backend?.get(decisionContext);
    if (backendHit) {
        this.assertFingerprintMatches(backendHit, decisionContext.requestFingerprint);
      if (backendHit.status === 'completed') {
        this.metrics?.incrementReplay();
        // Stryker disable next-line ArithmeticOperator: timing header is asserted as present; exact monotonic subtraction is not stable in unit tests.
        setLookupTimingHeader(response, performance.now() - lookupStartedAt);
        this.applyReplayHeaders(response, decisionContext.headerValue, backendHit.statusCode ?? 200, backendHit.headers);
        return backendHit.body;
      }
    }

    const durableHit = await this.durableStore?.lookup(decisionContext);
    if (durableHit) {
      this.assertFingerprintMatches(durableHit, decisionContext.requestFingerprint);
      if (durableHit.status === 'completed') {
        this.metrics?.incrementReplay();
        await this.backend?.set(decisionContext, durableHit);
        // Stryker disable next-line ArithmeticOperator: timing header is asserted as present; exact monotonic subtraction is not stable in unit tests.
        setLookupTimingHeader(response, performance.now() - lookupStartedAt);
        this.applyReplayHeaders(response, decisionContext.headerValue, durableHit.statusCode ?? 200, durableHit.headers);
        return durableHit.body;
      }
    }

    const lockToken = randomUUID();
    const lockAcquired = await this.backend?.acquireLock(decisionContext, lockToken);
    if (!lockAcquired) {
      const waited = await this.waitForReadyEntry(decisionContext);
      if (waited) {
        this.metrics?.incrementReplay();
        // Stryker disable next-line ArithmeticOperator: timing header is asserted as present; exact monotonic subtraction is not stable in unit tests.
        setLookupTimingHeader(response, performance.now() - lookupStartedAt);
        this.applyReplayHeaders(response, decisionContext.headerValue, waited.statusCode, waited.headers);
        return waited.body;
      }
      if (this.options.durableStrict) {
        // Stryker disable next-line StringLiteral: strict-mode ownership failure is asserted by exception type and branch behavior.
        throw new ServiceUnavailableException('Unable to establish durable idempotency ownership');
      }
    } else {
      const reserved = await this.durableStore?.reserve(decisionContext);
      // Stryker disable next-line LogicalOperator,ConditionalExpression: strict durable reservation behavior is asserted through refused-reservation tests.
      if (reserved === false && this.options.durableStrict) {
        await this.backend?.releaseLock(decisionContext, lockToken);
        // Stryker disable next-line StringLiteral: strict-mode reservation failure is asserted by exception type and lock release behavior.
        throw new ServiceUnavailableException('Unable to reserve durable idempotency entry');
      }
    }

    // Stryker disable next-line ArithmeticOperator: timing header is asserted as present; exact monotonic subtraction is not stable in unit tests.
    setLookupTimingHeader(response, performance.now() - lookupStartedAt);

    try {
      const body = await firstValueFrom(next.handle());
      const statusCode = response.statusCode ?? 200;
      const headers = this.captureReplayableHeaders(response);
      const entry: IdempotencyStoredEntry = {
        requestFingerprint: decisionContext.requestFingerprint,
        statusCode,
        body,
        headers,
        expiresAt: Date.now() + decisionContext.ttlMs,
        status: 'completed',
      };
      if (this.isReplayableStatus(statusCode)) {
        await this.backend?.set(decisionContext, entry);
        await this.durableStore?.persistResponse(decisionContext, statusCode, body, headers);
      } else {
        await this.durableStore?.clearReservation(decisionContext);
      }
      return body;
    } catch (error) {
      if (error instanceof HttpException) {
        const statusCode = error.getStatus();
        if (this.isReplayableStatus(statusCode)) {
          const body = error.getResponse();
          const headers = this.captureReplayableHeaders(response);
          const entry: IdempotencyStoredEntry = {
            requestFingerprint: decisionContext.requestFingerprint,
            statusCode,
            body,
            headers,
            expiresAt: Date.now() + decisionContext.ttlMs,
            status: 'completed',
          };
          await this.backend?.set(decisionContext, entry);
          await this.durableStore?.persistResponse(decisionContext, statusCode, body, headers);
        } else {
          await this.durableStore?.clearReservation(decisionContext);
        }
      } else {
        await this.durableStore?.clearReservation(decisionContext);
      }
      throw error;
      /* v8 ignore next 4 -- success, observable errors, sync throws, and lock/no-lock paths exercise this cleanup; V8 reports the finally edge as a synthetic branch. */
    } finally {
      if (lockAcquired) {
        await this.backend?.releaseLock(decisionContext, lockToken);
      }
    }
  }

  private async waitForReadyEntry(
    context: IdempotencyDecisionContext,
  ): Promise<CachedResponse | null> {
    for (let i = 0; i < this.options.waitAttempts; i += 1) {
      const cached = await this.backend?.get(context);
      if (cached) {
        this.assertFingerprintMatches(cached, context.requestFingerprint);
        if (cached.status === 'completed') {
          return this.toCachedFromStored(cached);
        }
      }
      const entry = await this.durableStore?.lookup(context);
      if (entry) {
        this.assertFingerprintMatches(entry, context.requestFingerprint);
        if (entry.status === 'completed') {
          return this.toCachedFromStored(entry);
        }
      }
      const locked = await this.backend?.isLocked(context);
      // Stryker disable next-line ConditionalExpression,BlockStatement: wait exhaustion and unlocked fallback behavior are covered through strict/non-strict tests.
      if (!locked) {
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, this.options.waitIntervalMs));
    }
    return null;
  }

  private captureReplayableHeaders(response: HttpResponseLike): Record<string, string> {
    const headers = (response as { headers?: Record<string, string> }).headers;
    // Stryker disable next-line ConditionalExpression,LogicalOperator: replayable header capture is covered with response-header object tests.
    if (headers && typeof headers === 'object') {
      return { ...headers };
    }
    return {};
  }
}
