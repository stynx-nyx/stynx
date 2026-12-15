import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, type Subscription } from 'rxjs';
import { generateRequestId, normalizeRequestId } from './request-id.js';
import { mayMintRequestId } from './request-id-mint.js';
import { isProbeRequest, requestIdRejection } from './request-id-rejection.js';
import type { RequestContextState } from './request-context.js';
import { RequestContextMutator } from './request-context.js';

function extractHeader(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }
  return undefined;
}

function extractLocale(value: unknown): string | undefined {
  const header = extractHeader(value)?.trim();
  if (!header) {
    return undefined;
  }
  return header.split(',')[0]?.trim() || undefined;
}

interface ResponseLike {
  setHeader(name: string, value: string): void;
}

interface RequestLike {
  app?: unknown;
  headers: Record<string, unknown>;
  method?: string;
  originalUrl?: string;
  url?: string;
  tenantId?: string;
  verifiedSessionId?: string;
  principal?: { id?: string };
  actor?: { id?: string };
  user?: { id?: string };
  stynxClaims?: {
    sub?: string;
    sid?: string;
    tenantId?: string;
  };
}

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  constructor(private readonly requestContextMutator: RequestContextMutator) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestLike>();
    const response = context.switchToHttp().getResponse<ResponseLike>();
    const activeRequestId = this.requestContextMutator.currentRequestId();
    if (activeRequestId) {
      const tenantId = request.tenantId ?? request.stynxClaims?.tenantId;
      const actorId = request.stynxClaims?.sub ?? request.principal?.id ?? request.actor?.id ?? request.user?.id;
      this.requestContextMutator.patch({
        ...(tenantId ? { tenantId } : {}),
        ...(actorId ? { actorId } : {}),
        ...(request.stynxClaims?.sid || request.verifiedSessionId ? { sessionId: request.stynxClaims?.sid ?? request.verifiedSessionId } : {}),
      });
      response.setHeader('X-Request-Id', activeRequestId);
      return next.handle();
    }
    const requestedId = extractHeader(request.headers['x-request-id']);
    if (requestedId === undefined && isProbeRequest(request)) {
      return next.handle();
    }
    // Opt-in only (`requestId.mintWhenAbsent`): an absent id on a listed route
    // is minted here; a present but invalid one is still rejected (SM-15).
    const serverMinted = mayMintRequestId(request);
    const requestId = serverMinted
      ? generateRequestId()
      : requestedId ? normalizeRequestId(requestedId) : undefined;

    if (!requestId) {
      throw requestIdRejection();
    }

    const locale = extractLocale(request.headers['accept-language']);
    const tenantId = request.tenantId ?? request.stynxClaims?.tenantId;
    const actorId = request.stynxClaims?.sub
      ?? request.principal?.id
      ?? request.actor?.id
      ?? request.user?.id;
    const sessionId = request.stynxClaims?.sid ?? request.verifiedSessionId;
    const seed: RequestContextState = {
      requestId,
      startedAt: new Date(),
      ...(tenantId ? { tenantId } : {}),
      ...(actorId ? { actorId } : {}),
      ...(sessionId ? { sessionId } : {}),
      ...(locale ? { locale } : {}),
      ...(serverMinted ? { requestIdServerMinted: true as const } : {}),
    };

    response.setHeader('X-Request-Id', seed.requestId);

    return new Observable<unknown>((subscriber) => {
      let subscription: Subscription | undefined;

      this.requestContextMutator.runWithRequestContext(seed, () => {
        subscription = next.handle().subscribe({
          next: (value) => subscriber.next(value),
          error: (error: unknown) => subscriber.error(error),
          complete: () => subscriber.complete(),
        });
      });

      return () => subscription?.unsubscribe();
    });
  }
}
