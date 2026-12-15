import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { RequestContextMissingError, RequestContextMutationError } from './errors.js';
import type { SystemExecutionContext } from './database.js';
import { generateRequestId } from './request-id.js';


const REQUEST_CONTEXT_KEY = Symbol('stynx.request-context');
const SYSTEM_CONTEXT_KEY = Symbol('stynx.system-context');
const optionalRequestContextKeys = ['tenantId', 'actorId', 'sessionId', 'locale', 'roles', 'requestIdServerMinted'] as const;

export interface RequestContextState {
  requestId: string;
  tenantId?: string;
  actorId?: string;
  sessionId?: string;
  locale?: string;
  /** Verified role codes of the actor; `Database.tx` writes them as `app.roles`. */
  roles?: readonly string[];
  /**
   * Present (and `true`) only when the client sent no `X-Request-Id` and the
   * route is listed in `requestId.mintWhenAbsent`, so the server minted the id.
   */
  requestIdServerMinted?: true;
  startedAt: Date;
}

export interface RequestContextPatch {
  tenantId?: string;
  actorId?: string;
  sessionId?: string;
  locale?: string;
  roles?: readonly string[];
}

export type CoreClsStore = {
  [REQUEST_CONTEXT_KEY]?: RequestContextState;
  [SYSTEM_CONTEXT_KEY]?: SystemExecutionContext;
};

@Injectable()
export class RequestContext {
  constructor(private readonly cls: ClsService<CoreClsStore>) {}

  get requestId(): string {
    return this.read().requestId;
  }

  get tenantId(): string | undefined {
    return this.read().tenantId;
  }

  get actorId(): string | undefined {
    return this.read().actorId;
  }

  get sessionId(): string | undefined {
    return this.read().sessionId;
  }

  get locale(): string | undefined {
    return this.read().locale;
  }

  get roles(): readonly string[] | undefined {
    return this.read().roles;
  }

  /** Whether the server minted this request's id (`requestId.mintWhenAbsent`). */
  get requestIdServerMinted(): boolean {
    return this.read().requestIdServerMinted === true;
  }

  get startedAt(): Date {
    return this.read().startedAt;
  }

  hasActiveContext(): boolean {
    return this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY) !== undefined;
  }

  snapshot(): Readonly<RequestContextState> {
    const state = this.read();
    return omitUndefinedOptionals({
      ...state,
      startedAt: new Date(state.startedAt),
    });
  }

  private read(): RequestContextState {
    const state = this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY);
    if (!state) {
      throw new RequestContextMissingError();
    }
    return state;
  }
}

@Injectable()
export class RequestContextMutator {
  constructor(private readonly cls: ClsService<CoreClsStore>) {}

  currentRequestId(): string | undefined {
    return this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY)?.requestId;
  }

  initialize(seed: RequestContextState): void {
    if (this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY) === undefined) {
      this.cls.set(REQUEST_CONTEXT_KEY, seed);
    }
  }

  runWithRequestContext<T>(
    seed: RequestContextState,
    fn: () => Promise<T> | T,
  ): Promise<T> | T {
    return this.cls.runWith(
      {
        [REQUEST_CONTEXT_KEY]: seed,
      },
      fn,
    );
  }

  runWithSystemContext<T>(
    reason: string,
    fn: (context: SystemExecutionContext) => Promise<T>,
  ): Promise<T> {
    const startedAt = new Date();
    const requestId = generateRequestId();
    const existing = this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY);
    const systemContext: SystemExecutionContext = {
      reason,
      requestId,
      ...(existing?.actorId !== undefined ? { actorId: existing.actorId } : {}),
      startedAt,
    };

    return Promise.resolve(
      this.cls.runWith(
        {
          [REQUEST_CONTEXT_KEY]: {
            requestId,
            startedAt,
            ...(existing?.actorId !== undefined ? { actorId: existing.actorId } : {}),
          },
          [SYSTEM_CONTEXT_KEY]: systemContext,
        },
        () => fn(systemContext),
      ),
    );
  }

  patch(patch: RequestContextPatch): void {
    const current = this.cls.get<RequestContextState>(REQUEST_CONTEXT_KEY);
    if (!current) {
      throw new RequestContextMutationError();
    }

    const next = omitUndefinedOptionals({ ...current, ...patch });

    this.cls.set(REQUEST_CONTEXT_KEY, next);
  }

  getSystemContext(): SystemExecutionContext | undefined {
    return this.cls.get<SystemExecutionContext>(SYSTEM_CONTEXT_KEY);
  }
}

function omitUndefinedOptionals(state: RequestContextState): RequestContextState {
  const next = { ...state };
  for (const key of optionalRequestContextKeys) {
    if (next[key] === undefined) {
      delete next[key];
    }
  }
  return next;
}
