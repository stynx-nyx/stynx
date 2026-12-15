import type { CallHandler, ExecutionContext } from '@nestjs/common';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { STYNX_IDEMPOTENT_ROUTE } from '../../src/constants.js';
import { IdempotencyInterceptor } from '../../src/idempotency.interceptor.js';
import type {
  IdempotencyBackend,
  IdempotencyInterceptorOptions,
  IdempotencyStore,
  IdempotencyStoredEntry,
} from '../../src/types.js';

function createHandler(): Function {
  const handler = function clientErrorPolicyHandler() {
    return undefined;
  };
  Reflect.defineMetadata(STYNX_IDEMPOTENT_ROUTE, { headerName: 'Idempotency-Key' }, handler);
  return handler;
}

function createResponse(statusCode = 200) {
  return {
    statusCode,
    headers: {} as Record<string, string>,
    status: vi.fn(function status(this: { statusCode: number }, code: number) {
      this.statusCode = code;
      return this;
    }),
    setHeader: vi.fn(function setHeader(
      this: { headers: Record<string, string> },
      name: string,
      value: string,
    ) {
      this.headers[name] = value;
    }),
  };
}

function createContext(
  request: Record<string, unknown>,
  response: Record<string, unknown>,
  handler: Function,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    getHandler: () => handler,
    getClass: () => class Controller {},
  } as unknown as ExecutionContext;
}

function createBackend(): IdempotencyBackend & { current: () => IdempotencyStoredEntry | null } {
  let entry: IdempotencyStoredEntry | null = null;
  let lockToken: string | null = null;
  return {
    current: () => entry,
    get: vi.fn(async () => entry),
    set: vi.fn(async (_context, next: IdempotencyStoredEntry) => {
      entry = next;
    }),
    acquireLock: vi.fn(async (_context, token: string) => {
      if (lockToken) return false;
      lockToken = token;
      return true;
    }),
    releaseLock: vi.fn(async (_context, token: string) => {
      if (lockToken === token) lockToken = null;
    }),
    isLocked: vi.fn(async () => lockToken !== null),
  };
}

function createStore(): IdempotencyStore {
  return {
    lookup: vi.fn(async () => null),
    reserve: vi.fn(async () => true),
    persistResponse: vi.fn(async () => true),
    clearReservation: vi.fn(async () => undefined),
  };
}

function request(body: unknown = { a: 1 }) {
  return {
    method: 'POST',
    url: '/v1/items',
    tenantId: 'tenant-a',
    actor: { id: 'user-a' },
    headers: { 'Idempotency-Key': 'k-policy' },
    body,
  };
}

function setup(options: IdempotencyInterceptorOptions) {
  const handler = createHandler();
  const backend = createBackend();
  const store = createStore();
  const interceptor = new IdempotencyInterceptor(new Reflector(), options, store, backend);
  const call = (next: CallHandler, response = createResponse(), body?: unknown) =>
    lastValueFrom(interceptor.intercept(createContext(request(body), response, handler), next));
  return { backend, store, call };
}

describe('IdempotencyInterceptor client-error replay policy', () => {
  it('does not store a 4xx success-path response when persistClientErrors is false, so a retry executes', async () => {
    const { backend, store, call } = setup({ persistClientErrors: false });
    const first: CallHandler = { handle: vi.fn(() => of({ rejected: true })) };

    await expect(call(first, createResponse(400))).resolves.toEqual({ rejected: true });
    expect(backend.set).not.toHaveBeenCalled();
    expect(store.persistResponse).not.toHaveBeenCalled();
    expect(store.clearReservation).toHaveBeenCalledTimes(1);
    expect(backend.releaseLock).toHaveBeenCalledTimes(1);

    const retry: CallHandler = { handle: vi.fn(() => of({ accepted: true })) };
    await expect(call(retry)).resolves.toEqual({ accepted: true });
    expect(retry.handle).toHaveBeenCalledTimes(1);
    expect(store.persistResponse).toHaveBeenCalledWith(
      expect.anything(),
      200,
      { accepted: true },
      expect.any(Object),
    );
  });

  it('does not store a 4xx HttpException and clears the reservation when persistClientErrors is false', async () => {
    const { backend, store, call } = setup({ persistClientErrors: false });
    const failing: CallHandler = {
      handle: vi.fn(() => throwError(() => new BadRequestException('invalid plate'))),
    };

    await expect(call(failing)).rejects.toBeInstanceOf(BadRequestException);
    expect(backend.set).not.toHaveBeenCalled();
    expect(store.persistResponse).not.toHaveBeenCalled();
    expect(store.clearReservation).toHaveBeenCalledTimes(1);
    expect(backend.current()).toBe(null);

    const corrected: CallHandler = { handle: vi.fn(() => of({ created: true })) };
    await expect(call(corrected)).resolves.toEqual({ created: true });
    expect(corrected.handle).toHaveBeenCalledTimes(1);
  });

  it('still stores 2xx and 3xx responses when persistClientErrors is false', async () => {
    const { backend, store, call } = setup({ persistClientErrors: false });

    await call({ handle: () => of({ moved: true }) }, createResponse(399));
    expect(backend.set).toHaveBeenCalledTimes(1);
    expect(store.persistResponse).toHaveBeenCalledWith(
      expect.anything(),
      399,
      { moved: true },
      expect.any(Object),
    );
    expect(store.clearReservation).not.toHaveBeenCalled();
  });

  it('keeps replaying 4xx responses by default (persistClientErrors true)', async () => {
    const { backend, store, call } = setup({});
    await expect(
      call({ handle: () => throwError(() => new HttpException({ code: 'DENIED' }, 403)) }),
    ).rejects.toBeInstanceOf(HttpException);
    expect(backend.set).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: 403 }),
    );
    expect(store.persistResponse).toHaveBeenCalledWith(
      expect.anything(),
      403,
      { code: 'DENIED' },
      expect.any(Object),
    );
    expect(store.clearReservation).not.toHaveBeenCalled();

    const response = createResponse();
    const retry: CallHandler = { handle: vi.fn(() => of({ never: true })) };
    await expect(call(retry, response)).resolves.toEqual({ code: 'DENIED' });
    expect(retry.handle).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(403);
  });

  it('keeps replaying 4xx success-path responses when persistClientErrors is explicitly true', async () => {
    const { backend, store, call } = setup({ persistClientErrors: true });
    await call({ handle: () => of({ partial: true }) }, createResponse(422));
    expect(backend.set).toHaveBeenCalledTimes(1);
    expect(store.persistResponse).toHaveBeenCalledWith(
      expect.anything(),
      422,
      { partial: true },
      expect.any(Object),
    );
  });

  it('never stores 5xx responses by default', async () => {
    const { backend, store, call } = setup({});
    await call({ handle: () => of({ broken: true }) }, createResponse(503));
    expect(backend.set).not.toHaveBeenCalled();
    expect(store.clearReservation).toHaveBeenCalledTimes(1);
  });

  it('applies a custom replayableStatus predicate on both paths, taking precedence over persistClientErrors', async () => {
    const replayableStatus = vi.fn((statusCode: number) => statusCode < 300 || statusCode === 409);
    const { backend, store, call } = setup({ replayableStatus, persistClientErrors: true });

    await expect(
      call({ handle: () => throwError(() => new HttpException('gone', 410)) }),
    ).rejects.toBeInstanceOf(HttpException);
    expect(replayableStatus).toHaveBeenLastCalledWith(410);
    expect(backend.set).not.toHaveBeenCalled();
    expect(store.clearReservation).toHaveBeenCalledTimes(1);

    await call({ handle: () => of({ redirect: true }) }, createResponse(302));
    expect(replayableStatus).toHaveBeenLastCalledWith(302);
    expect(backend.set).not.toHaveBeenCalled();
    expect(store.clearReservation).toHaveBeenCalledTimes(2);

    await expect(
      call({ handle: () => throwError(() => new ConflictException('duplicate')) }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(backend.set).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: 409 }),
    );
    expect(store.persistResponse).toHaveBeenCalledWith(
      expect.anything(),
      409,
      expect.anything(),
      expect.any(Object),
    );
  });

  it('a custom replayableStatus can opt 5xx responses into replay', async () => {
    const { backend, store, call } = setup({ replayableStatus: () => true });
    await call({ handle: () => of({ degraded: true }) }, createResponse(503));
    expect(backend.set).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: 503 }),
    );
    expect(store.clearReservation).not.toHaveBeenCalled();
  });
});

describe('IdempotencyInterceptor fingerprint mismatch status', () => {
  async function reuseWithDifferentBody(options: IdempotencyInterceptorOptions): Promise<unknown> {
    const { call } = setup(options);
    await call({ handle: () => of({ ok: true }) }, createResponse(), { a: 1 });
    return call({ handle: () => of({ ok: true }) }, createResponse(), { a: 2 }).catch(
      (error: unknown) => error,
    );
  }

  it('throws 422 UnprocessableEntityException by default', async () => {
    const error = await reuseWithDifferentBody({});
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as HttpException).getStatus()).toBe(422);
    expect((error as HttpException).message).toBe('IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY');
  });

  it('throws 422 when fingerprintMismatchStatus is 422', async () => {
    const error = await reuseWithDifferentBody({ fingerprintMismatchStatus: 422 });
    expect(error).toBeInstanceOf(UnprocessableEntityException);
  });

  it('throws 409 ConflictException with the same message when fingerprintMismatchStatus is 409', async () => {
    const conflict = await reuseWithDifferentBody({ fingerprintMismatchStatus: 409 });
    const unprocessable = await reuseWithDifferentBody({});
    expect(conflict).toBeInstanceOf(ConflictException);
    expect((conflict as HttpException).getStatus()).toBe(409);
    expect((conflict as HttpException).message).toBe('IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY');
    const {
      statusCode: _c,
      error: _ce,
      ...conflictBody
    } = (conflict as HttpException).getResponse() as Record<string, unknown>;
    const {
      statusCode: _u,
      error: _ue,
      ...unprocessableBody
    } = (unprocessable as HttpException).getResponse() as Record<string, unknown>;
    expect(conflictBody).toEqual(unprocessableBody);
  });
});

describe('IdempotencyInterceptor fingerprint mismatch code', () => {
  async function reuseWithDifferentBody(options: IdempotencyInterceptorOptions): Promise<unknown> {
    const { call } = setup(options);
    await call({ handle: () => of({ ok: true }) }, createResponse(), { a: 1 });
    return call({ handle: () => of({ ok: true }) }, createResponse(), { a: 2 }).catch(
      (error: unknown) => error,
    );
  }

  it('leaves the default 422 body without a code field', async () => {
    const error = await reuseWithDifferentBody({});
    expect((error as HttpException).getResponse()).toEqual({
      statusCode: 422,
      message: 'IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY',
      error: 'Unprocessable Entity',
    });
  });

  it('adds the consumer code to a 409 body and keeps the message', async () => {
    const error = await reuseWithDifferentBody({
      fingerprintMismatchStatus: 409,
      fingerprintMismatchCode: 'TEAT.IDEMPOTENCY_REPLAY',
    });
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as HttpException).getStatus()).toBe(409);
    expect((error as HttpException).message).toBe('IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY');
    expect((error as HttpException).getResponse()).toEqual({
      statusCode: 409,
      message: 'IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY',
      error: 'Conflict',
      code: 'TEAT.IDEMPOTENCY_REPLAY',
    });
  });

  it('adds the consumer code to the default 422 body', async () => {
    const error = await reuseWithDifferentBody({ fingerprintMismatchCode: 'APP.KEY_REUSED' });
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as HttpException).message).toBe('IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY');
    expect((error as HttpException).getResponse()).toEqual({
      statusCode: 422,
      message: 'IDEMPOTENT_KEY_REUSE_DIFFERENT_BODY',
      error: 'Unprocessable Entity',
      code: 'APP.KEY_REUSED',
    });
  });
});
