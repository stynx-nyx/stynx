import { Inject, Injectable, type OnModuleInit, Optional } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { STYNX_CORE_OPTIONS } from './tokens.js';

/**
 * What a server-minted request id rule sees about the incoming request. The
 * path is the full request path (global prefix included) without the query
 * string; the method is upper-case.
 */
export interface RequestIdMintRequest {
  method: string;
  path: string;
  headers: Readonly<Record<string, unknown>>;
}

/**
 * A route whose callers cannot send `X-Request-Id` (an external webhook, a
 * browser `EventSource`). `path` is either a `RegExp` tested against the path
 * without query string, or a literal path in which a `:name` segment matches
 * exactly one non-empty segment and a trailing `/*` matches any rest
 * (including none). `method` restricts the rule to one or more HTTP methods;
 * absent, every method matches.
 */
export interface RequestIdMintRoute {
  method?: string | readonly string[];
  path: string | RegExp;
}

/** A route declaration or a predicate over the request. */
export type RequestIdMintRule = RequestIdMintRoute | ((request: RequestIdMintRequest) => boolean);

/** `StynxCoreModuleOptions.requestId`. */
export interface StynxRequestIdOptions {
  /**
   * Opt-in escape hatch from the client-minted `X-Request-Id` rule (SM-15,
   * D-014). On a request that matches one of these rules and carries **no**
   * `X-Request-Id`, the server mints a UUIDv7, marks the request context
   * `requestIdServerMinted: true` and echoes the id in the `X-Request-Id`
   * response header. A present but invalid header is still rejected with the
   * SM-15 400. Default: no rule, every non-probe request must carry its own id.
   */
  mintWhenAbsent?: readonly RequestIdMintRule[];
}

type CompiledRule = (request: RequestIdMintRequest) => boolean;

interface MintRequestLike {
  app?: unknown;
  headers: Record<string, unknown>;
  method?: string;
  originalUrl?: string;
  url?: string;
}

// Rules are kept per HTTP server instance (the request's `app`), registered
// once at module init. Several `StynxCoreModule.forRoot()` imports in one
// application add to the same list; two applications in one process never
// share rules. The request path only reads this map (S-12).
const rulesByApp = new WeakMap<object, CompiledRule[]>();

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function compilePath(path: string): RegExp {
  const wildcard = path.endsWith('/*');
  const base = wildcard ? path.slice(0, -2) : path;
  const source = base
    .split('/')
    .map((segment) => (segment.startsWith(':') ? '[^/]+' : escapeRegExp(segment)))
    .join('/');
  return new RegExp(`^${source}${wildcard ? '(?:/.*)?' : ''}$`, 'u');
}

/** Compiles a rule once; the returned matcher is pure. */
export function compileRequestIdMintRule(rule: RequestIdMintRule): CompiledRule {
  if (typeof rule === 'function') return rule;
  const methods =
    rule.method === undefined
      ? undefined
      : new Set(
          (typeof rule.method === 'string' ? [rule.method] : rule.method).map((m) =>
            m.toUpperCase(),
          ),
        );
  const pattern = typeof rule.path === 'string' ? compilePath(rule.path) : rule.path;
  return (request) => {
    if (methods && !methods.has(request.method)) return false;
    pattern.lastIndex = 0;
    return pattern.test(request.path);
  };
}

/** Adds rules for one HTTP server instance (see `RequestIdMintRegistrar`). */
export function registerRequestIdMintRules(app: object, rules: readonly RequestIdMintRule[]): void {
  if (rules.length === 0) return;
  const existing = rulesByApp.get(app) ?? [];
  rulesByApp.set(app, [...existing, ...rules.map(compileRequestIdMintRule)]);
}

/**
 * Whether the server may mint the request id for this request: the header is
 * absent and a rule registered for the request's HTTP server matches.
 */
export function mayMintRequestId(request: MintRequestLike): boolean {
  if (request.headers['x-request-id'] !== undefined) return false;
  const app = request.app;
  if (typeof app !== 'object' && typeof app !== 'function') return false;
  const rules = rulesByApp.get(app as object);
  if (!rules) return false;
  const url = request.originalUrl ?? request.url ?? '';
  const view: RequestIdMintRequest = {
    method: (request.method ?? '').toUpperCase(),
    path: url.split('?')[0]!,
    headers: request.headers,
  };
  return rules.some((rule) => rule(view));
}

interface OptionsWithRequestId {
  requestId?: StynxRequestIdOptions;
}

/**
 * Registers `options.requestId.mintWhenAbsent` against the application's HTTP
 * server at module init, so the CLS middleware and `RequestContextInterceptor`
 * can consult it without any per-request provider lookup (S-12).
 */
@Injectable()
export class RequestIdMintRegistrar implements OnModuleInit {
  constructor(
    @Inject(STYNX_CORE_OPTIONS) private readonly options: OptionsWithRequestId,
    @Optional() private readonly adapterHost?: HttpAdapterHost,
  ) {}

  onModuleInit(): void {
    const rules = this.options.requestId?.mintWhenAbsent ?? [];
    const instance: unknown = this.adapterHost?.httpAdapter?.getInstance();
    if (
      rules.length === 0 ||
      (typeof instance !== 'object' && typeof instance !== 'function') ||
      instance === null
    ) {
      return;
    }
    registerRequestIdMintRules(instance, rules);
  }
}
