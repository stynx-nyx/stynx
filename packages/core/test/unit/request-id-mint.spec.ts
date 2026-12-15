import { BadRequestException } from '@nestjs/common';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { RequestContextInterceptor } from '../../src/request-context.interceptor.js';
import {
  RequestContext,
  RequestContextMutator,
  type RequestContextState,
} from '../../src/request-context.js';
import { isRequestId } from '../../src/request-id.js';
import {
  compileRequestIdMintRule,
  mayMintRequestId,
  registerRequestIdMintRules,
  RequestIdMintRegistrar,
} from '../../src/request-id-mint.js';

class FakeClsService {
  public store = new Map<PropertyKey, unknown>();

  get<T>(key: PropertyKey): T | undefined {
    return this.store.get(key) as T | undefined;
  }

  set(key: PropertyKey, value: unknown): void {
    this.store.set(key, value);
  }

  runWith<T>(store: Record<PropertyKey, unknown>, fn: () => T): T {
    const previous = this.store;
    this.store = new Map(
      Reflect.ownKeys(store).map((key) => [key, (store as Record<PropertyKey, unknown>)[key]]),
    );
    try {
      return fn();
    } finally {
      this.store = previous;
    }
  }
}

function view(method: string, path: string) {
  return { method, path, headers: {} };
}

function run(observable: Observable<unknown>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    observable.subscribe({ next: resolve, error: reject });
  });
}

describe('compileRequestIdMintRule', () => {
  it('matches a literal path exactly, for any method when none is given', () => {
    const rule = compileRequestIdMintRule({ path: '/webhooks/renach' });
    expect(rule(view('POST', '/webhooks/renach'))).toBe(true);
    expect(rule(view('GET', '/webhooks/renach'))).toBe(true);
    expect(rule(view('POST', '/webhooks/renach/extra'))).toBe(false);
    expect(rule(view('POST', '/webhooks/renachx'))).toBe(false);
    expect(rule(view('POST', '/webhooks.renach'))).toBe(false);
  });

  it('escapes regular-expression characters in literal segments', () => {
    const rule = compileRequestIdMintRule({ path: '/v1.0/hook' });
    expect(rule(view('POST', '/v1.0/hook'))).toBe(true);
    expect(rule(view('POST', '/v1x0/hook'))).toBe(false);
  });

  it('matches one non-empty segment for a :name segment', () => {
    const rule = compileRequestIdMintRule({ method: 'post', path: '/webhooks/:provider/events' });
    expect(rule(view('POST', '/webhooks/sefaz/events'))).toBe(true);
    expect(rule(view('POST', '/webhooks//events'))).toBe(false);
    expect(rule(view('POST', '/webhooks/a/b/events'))).toBe(false);
    expect(rule(view('GET', '/webhooks/sefaz/events'))).toBe(false);
  });

  it('matches any rest, including none, for a trailing /*', () => {
    const rule = compileRequestIdMintRule({ method: ['GET', 'head'], path: '/streams/*' });
    expect(rule(view('GET', '/streams'))).toBe(true);
    expect(rule(view('HEAD', '/streams/a/b'))).toBe(true);
    expect(rule(view('GET', '/streamsx'))).toBe(false);
    expect(rule(view('POST', '/streams/a'))).toBe(false);
  });

  it('tests a RegExp path repeatably, even with a global flag', () => {
    const rule = compileRequestIdMintRule({ path: /^\/sse\/[a-z]+$/g });
    expect(rule(view('GET', '/sse/feed'))).toBe(true);
    expect(rule(view('GET', '/sse/feed'))).toBe(true);
    expect(rule(view('GET', '/sse/1'))).toBe(false);
  });

  it('uses a predicate as given', () => {
    const predicate = (request: { method: string; path: string }) =>
      request.path.startsWith('/pec/');
    const rule = compileRequestIdMintRule(predicate);
    expect(rule).toBe(predicate);
  });
});

describe('mayMintRequestId', () => {
  it('mints only when the header is absent and a registered rule matches the request app', () => {
    const app = {};
    const seen: unknown[] = [];
    registerRequestIdMintRules(app, [
      { method: 'POST', path: '/webhooks/:provider' },
      (request) => {
        seen.push(request);
        return false;
      },
    ]);

    expect(
      mayMintRequestId({ app, headers: {}, method: 'post', originalUrl: '/webhooks/renach?x=1' }),
    ).toBe(true);
    expect(
      mayMintRequestId({
        app,
        headers: { 'x-request-id': '' },
        method: 'POST',
        originalUrl: '/webhooks/renach',
      }),
    ).toBe(false);
    expect(
      mayMintRequestId({
        app,
        headers: { 'x-request-id': 'bad' },
        method: 'POST',
        url: '/webhooks/renach',
      }),
    ).toBe(false);
    expect(mayMintRequestId({ app, headers: {}, method: 'POST', url: '/webhooks/renach' })).toBe(
      true,
    );
    expect(mayMintRequestId({ app, headers: { a: '1' } })).toBe(false);
    expect(seen).toEqual([{ method: '', path: '', headers: { a: '1' } }]);
  });

  it('never mints without an app, for an app without rules, or for a primitive app', () => {
    expect(mayMintRequestId({ headers: {}, method: 'POST', url: '/webhooks/renach' })).toBe(false);
    expect(
      mayMintRequestId({ app: {}, headers: {}, method: 'POST', url: '/webhooks/renach' }),
    ).toBe(false);
    expect(
      mayMintRequestId({ app: 'app', headers: {}, method: 'POST', url: '/webhooks/renach' }),
    ).toBe(false);
    expect(
      mayMintRequestId({ app: null, headers: {}, method: 'POST', url: '/webhooks/renach' }),
    ).toBe(false);
  });

  it('keeps rules per app and accumulates registrations on the same app', () => {
    const first = function firstApp() {};
    const second = {};
    registerRequestIdMintRules(first, [{ path: '/a' }]);
    registerRequestIdMintRules(first, []);
    registerRequestIdMintRules(first, [{ path: '/b' }]);

    expect(mayMintRequestId({ app: first, headers: {}, method: 'GET', url: '/a' })).toBe(true);
    expect(mayMintRequestId({ app: first, headers: {}, method: 'GET', url: '/b' })).toBe(true);
    expect(mayMintRequestId({ app: second, headers: {}, method: 'GET', url: '/a' })).toBe(false);
  });
});

describe('RequestIdMintRegistrar', () => {
  function host(instance: unknown): HttpAdapterHost {
    return { httpAdapter: { getInstance: () => instance } } as unknown as HttpAdapterHost;
  }

  it('registers the configured rules against the HTTP server instance at init', () => {
    const app = {};
    new RequestIdMintRegistrar(
      { requestId: { mintWhenAbsent: [{ path: '/hook' }] } },
      host(app),
    ).onModuleInit();
    expect(mayMintRequestId({ app, headers: {}, method: 'POST', url: '/hook' })).toBe(true);
  });

  it('registers nothing by default, without an HTTP adapter, or for a missing instance', () => {
    const app = {};
    new RequestIdMintRegistrar({}, host(app)).onModuleInit();
    new RequestIdMintRegistrar({ requestId: {} }, host(app)).onModuleInit();
    expect(mayMintRequestId({ app, headers: {}, method: 'POST', url: '/hook' })).toBe(false);

    const rules = { requestId: { mintWhenAbsent: [{ path: '/hook' }] } };
    expect(() => new RequestIdMintRegistrar(rules).onModuleInit()).not.toThrow();
    expect(() =>
      new RequestIdMintRegistrar(rules, {} as HttpAdapterHost).onModuleInit(),
    ).not.toThrow();
    expect(() => new RequestIdMintRegistrar(rules, host(null)).onModuleInit()).not.toThrow();
    expect(() => new RequestIdMintRegistrar(rules, host('primitive')).onModuleInit()).not.toThrow();
  });

  it('accepts a function HTTP server instance', () => {
    const app = function expressApp() {};
    new RequestIdMintRegistrar(
      { requestId: { mintWhenAbsent: [{ path: '/fn' }] } },
      host(app),
    ).onModuleInit();
    expect(mayMintRequestId({ app, headers: {}, method: 'GET', url: '/fn' })).toBe(true);
  });
});

describe('RequestContextInterceptor with requestId.mintWhenAbsent', () => {
  const CLIENT_REQUEST_ID = '0190abcd-1234-7abc-89ab-0123456789ff';
  const app = {};
  registerRequestIdMintRules(app, [{ method: 'POST', path: '/webhooks/:provider' }]);

  let cls: FakeClsService;
  let interceptor: RequestContextInterceptor;

  beforeEach(() => {
    cls = new FakeClsService();
    interceptor = new RequestContextInterceptor(new RequestContextMutator(cls as never));
  });

  function makeContext(request: Record<string, unknown>) {
    const response = { setHeader: vi.fn() };
    const context = {
      switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    } as unknown as ExecutionContext;
    return { context, response };
  }

  it('mints a UUIDv7 for an id-less listed route, flags it and echoes it', async () => {
    const { context, response } = makeContext({
      app,
      headers: {},
      method: 'POST',
      originalUrl: '/webhooks/sefaz',
    });
    let seen: RequestContextState | undefined;
    const handler: CallHandler = {
      handle: () => {
        seen = new RequestContext(cls as never).snapshot();
        return of(new RequestContext(cls as never).requestIdServerMinted);
      },
    };

    await expect(run(interceptor.intercept(context, handler))).resolves.toBe(true);
    expect(isRequestId(seen!.requestId)).toBe(true);
    expect(seen!.requestIdServerMinted).toBe(true);
    expect(response.setHeader).toHaveBeenCalledWith('X-Request-Id', seen!.requestId);
  });

  it('keeps a client id on a listed route and does not flag it', async () => {
    const { context, response } = makeContext({
      app,
      headers: { 'x-request-id': CLIENT_REQUEST_ID },
      method: 'POST',
      originalUrl: '/webhooks/sefaz',
    });
    const handler: CallHandler = {
      handle: () => of(new RequestContext(cls as never).snapshot()),
    };

    const snapshot = (await run(interceptor.intercept(context, handler))) as RequestContextState;
    expect(snapshot.requestId).toBe(CLIENT_REQUEST_ID);
    expect('requestIdServerMinted' in snapshot).toBe(false);
    expect(response.setHeader).toHaveBeenCalledWith('X-Request-Id', CLIENT_REQUEST_ID);
  });

  it('still rejects a present but invalid id on a listed route (SM-15)', () => {
    const { context, response } = makeContext({
      app,
      headers: { 'x-request-id': 'not-a-uuidv7' },
      method: 'POST',
      originalUrl: '/webhooks/sefaz',
    });
    expect(() => interceptor.intercept(context, { handle: () => of('x') })).toThrow(
      BadRequestException,
    );
    expect(response.setHeader).not.toHaveBeenCalled();
  });

  it('still rejects a missing id on a route that is not listed', () => {
    const { context } = makeContext({
      app,
      headers: {},
      method: 'GET',
      originalUrl: '/webhooks/sefaz',
    });
    expect(() => interceptor.intercept(context, { handle: () => of('x') })).toThrow(
      BadRequestException,
    );
  });
});

describe('RequestContext.requestIdServerMinted', () => {
  it('is false for a client id and true for a server-minted one', () => {
    const cls = new FakeClsService();
    const mutator = new RequestContextMutator(cls as never);
    const context = new RequestContext(cls as never);
    const startedAt = new Date(0);
    mutator.runWithRequestContext({ requestId: 'client', startedAt }, () => {
      expect(context.requestIdServerMinted).toBe(false);
    });
    mutator.runWithRequestContext(
      { requestId: 'minted', startedAt, requestIdServerMinted: true },
      () => {
        mutator.patch({ tenantId: 't1' });
        expect(context.requestIdServerMinted).toBe(true);
        expect(context.snapshot()).toEqual({
          requestId: 'minted',
          startedAt,
          requestIdServerMinted: true,
          tenantId: 't1',
        });
      },
    );
  });
});
