# `@stynx-nyx/backend` — meta-package mounting 10 modular submodules into the STYNX backend pipeline

## Revision preconditions (1.5)

`@RequireIfMatch()` parses one strong quoted nonnegative integer ETag before
the handler, and `@IfMatchRevision()` supplies that revision as a method
parameter. An absent header yields a 428 law envelope; a malformed header or
stale revision yields 412. The route owner must compare the supplied revision
atomically with the stored value and throw `PreconditionFailedError` on a race.
`@RevisionETag()` sets a strong ETag from a successful response body's safe
integer `revision` without changing the body. Register
`IfMatchExceptionFilter` explicitly on routes that throw the precondition
errors without using `@RequireIfMatch()`.

When combined with `@TransactionalCommand()`, validate the returned revision
inside the command boundary before commit. The ETag is among the headers
persisted for idempotent replay; no ETag is sent for a failed command.

`@stynx-nyx/backend` is the canonical aggregation layer for a STYNX-based NestJS app. It is **not** a single module — it composes 10 independently-mountable submodules (auth, authorization, audit, db-context, idempotency, identity-admin, pipeline, rate-limit, sla, storage) that each wrap one (or one-and-a-half) corresponding `@stynx-nyx/<pkg>` package and apply backend-specific glue (interceptors, guards, DI-token rebinding). You import the submodules you need à la carte in your `AppModule`. The full integration pattern is: mount `StynxCoreModule` from `@stynx-nyx/core` first, then layer the `@stynx-nyx/backend` submodules.

The `StynxPlatformPipelineModule` is the foundation: it's the global request-pipeline (rate-limit guard, SLA monitor, idempotency interceptor) every STYNX app wires once. Mount that first; the other submodules layer onto it.

## Purpose

For inbound webhooks, `StynxWebhookSignatureModule.forRoot(options)` provides
`WebhookSignatureGuard`. Enable Nest `rawBody: true`, provide a shared atomic
replay store in the options, and apply the guard to the route. Its
`onVerified` callback runs only after HMAC and replay verification; establish
tenant or actor identity there only from signed fields or a trusted sender
mapping. Rejections return 401, replay-store outages 503, and callback or
clock failures 500. See the
[STYNX 1.5 utility contract](../../docs/framework/contracts/utilities-1.5.md)
for the tenancy handoff and guard order.

A STYNX app needs auth + authorization + audit + idempotency + rate-limit + DB-context + storage + admin endpoints + SLA monitoring all wired together with the right interceptor ordering and DI-token bindings. Doing this by hand from the underlying `@stynx-nyx/auth`, `@stynx-nyx/audit`, etc. packages is mechanical but order-sensitive. `@stynx-nyx/backend`'s submodules pre-bind the canonical wiring so you import once and get the right pipeline.

You reach for `@stynx-nyx/backend` immediately after `@stynx-nyx/core` when building a new app. Adopters porting from a legacy stack typically wire submodules incrementally as they migrate routes.

What it does NOT do: it does not REPLACE the underlying `@stynx-nyx/*` packages — it consumes them. If you need fine-grained control (custom interceptor ordering, swap-out adapters, custom DI bindings), import the underlying packages directly and skip the backend submodule. The submodules are "convenient default wirings", not "the only way".

## Audience

Backend developers building a STYNX-based NestJS app. Audience-pitch: _"I want to mount auth + idempotency + audit + rate-limit + SLA without writing the wiring code"_ → mount the backend submodules. _"I need a custom interceptor order or a swap-out audit sink"_ → import the underlying `@stynx-nyx/*` packages directly.

## Install

```bash
pnpm add @stynx-nyx/backend
```

**Dependencies and version ranges:** see [Generated dependency reference](#generated-dependency-reference).

## Quick start

```ts
// src/app.module.ts — typical STYNX app composition
import { Module } from '@nestjs/common';
import { StynxCoreModule } from '@stynx-nyx/core';
import {
  StynxPlatformPipelineModule,
  StynxBackendAuthModule,
  StynxBackendAuditModule,
  StynxDbContextModule,
} from '@stynx-nyx/backend';

@Module({
  imports: [
    StynxCoreModule.forRoot({ appName: 'my-app', schema: ConfigSchema }),
    StynxPlatformPipelineModule.forRoot({
      rateLimit: { default: { window: '1m', max: 60 } },
      sla: { thresholds: { p99: '500ms' } },
      idempotency: {},
    }),
    StynxBackendAuthModule.forRoot({/* verifier config */}),
    StynxBackendAuditModule.forRoot({}),
    StynxDbContextModule.forRoot({}),
  ],
})
export class AppModule {}
```

That gives you: authenticated requests with principal + tenant attached, rate-limit guarding, SLA monitoring, idempotency replay, audit-event emission on mutating endpoints, and a tenant-aware DB context — all from one composition.

## Public API surface

### Submodules

| Submodule                       | Wraps                                                                           | Wave                | Documentation                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| `StynxPlatformPipelineModule`   | Rate-limit + SLA + idempotency interceptors as global APP_GUARD/APP_INTERCEPTOR | **W02 (this wave)** | [`backend/pipeline`](/docs/packages/backend/pipeline/)                              |
| `StynxBackendAuthModule`        | `@stynx-nyx/auth` — JWT verifier + AuthContextGuard                             | W03                 | [`backend/auth`](/docs/packages/backend/auth/) (live after W03)                     |
| `StynxAuthorizationModule`      | Role + permission predicates                                                    | W03                 | [`backend/authorization`](/docs/packages/backend/authorization/) (live after W03)   |
| `StynxBackendIdempotencyModule` | `@stynx-nyx/idempotency` — interceptor + store wiring                           | W03                 | [`backend/idempotency`](/docs/packages/backend/idempotency/) (live after W03)       |
| `StynxIdentityAdminModule`      | User/role/group admin endpoints                                                 | W03                 | [`backend/identity-admin`](/docs/packages/backend/identity-admin/) (live after W03) |
| `StynxBackendRateLimitModule`   | `@stynx-nyx/ratelimit` — global guard wiring                                    | W03                 | [`backend/rate-limit`](/docs/packages/backend/rate-limit/) (live after W03)         |
| `StynxBackendAuditModule`       | `@stynx-nyx/audit` — interceptor + sink wiring                                  | W04                 | [`backend/audit`](/docs/packages/backend/audit/) (live after W04)                   |
| `StynxDbContextModule`          | `@stynx-nyx/data` — request-scoped DB session                                   | W04                 | [`backend/db-context`](/docs/packages/backend/db-context/) (live after W04)         |
| `StynxSlaModule`                | SLA threshold monitoring                                                        | W04                 | [`backend/sla`](/docs/packages/backend/sla/) (live after W04)                       |
| `StynxBackendStorageModule`     | `@stynx-nyx/storage` — S3 wiring                                                | W04                 | [`backend/storage`](/docs/packages/backend/storage/) (live after W04)               |

### Re-exports from `@stynx-nyx/contracts`

For convenience, `@stynx-nyx/backend` re-exports the full `@stynx-nyx/contracts` surface so app code can import shared types from a single point (`Principal`, `RequestActor`, `AuditEventEnvelope`, etc.). Both import paths are equivalent — pick by convention.

### Decorators

| Export                                | Targets                  | Description                            |
| ------------------------------------- | ------------------------ | -------------------------------------- |
| `@CurrentPrincipal()`                 | Controller method params | Inject the request's `Principal`.      |
| `@RequirePermissions(...permissions)` | Controller methods       | Declarative permission guard.          |
| `@Audit({ action, resource })`        | Controller methods       | Mark a method as audit-event-emitting. |

### Default policy implementations

`StynxAuthorizationModule.forRoot({ global: true })` installs the
`AuthorizationGuard` as an `APP_GUARD`; it stays local by default. For global
use, import the authentication APP_GUARD module before authorization so the
principal and verified tenant are available when policy runs. See
[`docs/authorization.md`](https://github.com/stynx-nyx/stynx/blob/main/packages/backend/docs/authorization.md) for target resolution and
denial options.

| Export                              | Description                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `DefaultPrincipalMapper`            | Maps a JWT claim set to the canonical `Principal` shape. Swappable.              |
| `DefaultPolicyEvaluator`            | Evaluates `@RequirePermissions(...)` against `Principal.permissions`. Swappable. |
| `RequiredTenantHeaderResolver`      | Default `TenantResolver`: requires `X-Tenant-Id` header.                         |
| `ClaimFirstTenantEntitlementPolicy` | Default `TenantEntitlementPolicy`: checks JWT claim first, DB-fallback second.   |
| `SqlTenantEntitlementFallback`      | Default DB-fallback for entitlement check.                                       |

## Server-sent events

`StynxEventStreamModule.forRoot({ contextRunner })` binds the SSE service to a request-context runner. The concrete `Database` from `@stynx-nyx/data` exposes `withRequestContext(scope, fn)`; the abstract `Database` from `@stynx-nyx/core` does not. When the Nest module is declared before its data provider is instantiated, use a lazy adapter and bind the concrete database during bootstrap, before serving requests. The module also accepts a scheduler and metrics sink. `StynxEventStreamService.open()` receives a tenant/actor scope, a pluggable `EventStreamSource`, and route options such as `project`, `tickMs`, and `batchSize`.

```ts
import { Controller, Get, Module, Req, Res } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  StynxEventStreamModule,
  StynxEventStreamService,
  type EventStreamContextRunner,
} from '@stynx-nyx/backend';
import { Database } from '@stynx-nyx/data';

let dataDatabase: Database | undefined;
const contextRunner: EventStreamContextRunner = {
  withRequestContext(scope, fn) {
    if (!dataDatabase) throw new Error('SSE database is not bound');
    return dataDatabase.withRequestContext(scope, fn);
  },
};

@Controller()
class EventsController {
  constructor(private readonly streams: StynxEventStreamService) {}

  @Get('events')
  async events(@Req() request: SseRequest, @Res() response: SseResponse) {
    await this.streams.open(request, response, eventSource, {
      scope: { tenantId: request.tenantId, actorId: request.actorId },
      project: (row) => row.payload,
      tickMs: 1_000,
      batchSize: 100,
    });
  }
}

@Module({
  imports: [StynxEventStreamModule.forRoot({ contextRunner })],
  controllers: [EventsController],
})
class EventsModule {}

// In bootstrap, after AppModule has registered Database and EventsModule:
const app = await NestFactory.create(AppModule);
dataDatabase = app.get(Database);
await app.listen(3000);
```

Here `AppModule` registers the data and events modules, while `eventSource`, `SseRequest`, and `SseResponse` are supplied by the application. The route uses manual `@Res()` response handling and must avoid response-mapping, buffering, or serialization interceptors that delay frames. Its source must enforce tenant isolation with PostgreSQL RLS, including `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on replay tables. `listSince` returns rows strictly after `(createdAt, id)`, ordered by `(createdAt ASC, id ASC)`; `findById` and `now` run inside the same captured tenant/actor request context, including on reconnect and scheduled ticks. The source must also provide commit-monotonic visibility: no row may first become visible at or before the opening or advanced cursor. A timestamp assigned before commit without a commit-order guarantee or stable visibility watermark can make the strict cursor miss that row permanently, breaking at-least-once delivery. The outbox's current upsert table is not an append-only replay source. A default outbox adapter awaits a separate UPS-OBX decision on append-only storage, commit-order visibility, retention and RLS; using the current upsert table risks lost events.

## `AuthContextGuard` public routes and credential errors

`AuthContextGuard` (mounted by `StynxAuthModule.forRoot({ tokenVerifier })`)
skips authentication for handlers or controllers marked `@Public()` from
`@stynx-nyx/auth` (the `STYNX_PUBLIC_ROUTE` marker from `@stynx-nyx/core`),
read with `Reflector.getAllAndOverride` on handler then class, so a handler
marked `SetMetadata(STYNX_PUBLIC_ROUTE, false)` opts out of a public
controller. A public route gets no principal, user or tenant. Routes marked
`@PublicTenantRoute()` keep their own public-tenant handling.

On a protected route, an `InvalidCredentialError` thrown by the token verifier
becomes `401 Unauthorized` with the message `Invalid bearer token`; the
verifier's message is not returned. Any other verifier error (for example a
JWKS fetch failure) propagates unchanged.

## Transactional commands

Apply platform migration `0020_transactional_commands.sql` and mount
`StynxTransactionalCommandModule.forRoot({ auditSink })` with a sink that supports
`writeInTransaction`. Mark each protected method with `@TransactionalCommand()`,
`@Idempotent({ transactional: true })`, `@Audit({ action, entity,
transactional: true })`, and a built-in STYNX auth guard via route/class
`@UseGuards` or a Nest `APP_GUARD` provider. Imperative `app.useGlobalGuards()`
does not supply the bootstrap provenance check. Public tenant commands also
require `StynxTenancyModule` and `@PublicTenantRoute()`.

The application pool must connect as `stynx_app`. Before handler SQL, the
boundary checks its live database role, tenant and actor against the verified
request context. Domain SQL, the audit event and the idempotency completion
share that transaction. `CommittedCommandError(statusCode, body, headers?)`
selects an error response for commit and replay; a plain thrown exception
rolls back. `persistStatus` can exclude a marked response. An unselected
successful response commits its domain and audit work but clears the key;
an unselected error rolls back.

Replays preserve the exact UTF-8 JSON body, status and these response headers:
`location`, `retry-after`, `cache-control`, `etag`. Cookies, hop-by-hop and
request-specific headers are never stored. The default scope is the trusted
actor ID; a public route must choose its scope explicitly. A repeated key
with a different method, concrete path or JSON body returns HTTP 409.

The default mismatch code is `IDEMPOTENCY:CONFLICT:duplicate-key`; a custom
`mismatchCode` must match the `errorCode` pattern in the STYNX error-envelope
schema. The module checks its code and lock timeout in `forRoot`, then checks
marked route overrides and idempotency TTLs at application bootstrap.

Rejections produced by this command boundary use the canonical envelope
`{ statusCode, errorCode, message, requestId, retryable }`; key conflicts also
include `details: { key }`. The response `X-Request-Id` equals `requestId`.
An in-progress key returns retryable HTTP 409, while a failed transaction
dependency returns nonretryable HTTP 503. Consumers migrating from the
pre-release CTG5 shape should read `errorCode` instead of `code` and `details`
instead of `context`. Data-layer errors, the legacy idempotency 422 and
consumer-selected responses retain their existing bodies.

## Configuration

Each submodule has its own `.forRoot()` options. See the per-submodule pages linked above.

The `StynxPlatformPipelineModule` accepts top-level options for the three pipeline pieces:

| Option        | Type                                     | Default | Description                                         |
| ------------- | ---------------------------------------- | ------- | --------------------------------------------------- |
| `rateLimit`   | `StynxRateLimitModuleOptions \| false`   | enabled | Pass `false` to disable; pass options to configure. |
| `sla`         | `StynxSlaModuleOptions \| false`         | enabled | Pass `false` to disable.                            |
| `idempotency` | `StynxIdempotencyModuleOptions \| false` | enabled | Pass `false` to disable.                            |

## Examples

### Example 1 — minimal app (foundation only)

```ts
@Module({
  imports: [
    StynxCoreModule.forRoot({ appName: 'minimal', schema: ConfigSchema }),
    StynxPlatformPipelineModule.forRoot({}),
  ],
})
export class AppModule {}
```

Gets you request-context + error filter + the platform pipeline (rate-limit + SLA + idempotency). No auth, no DB, no audit.

### Example 2 — auth + audit

```ts
@Module({
  imports: [
    StynxCoreModule.forRoot({ appName: 'app', schema: ConfigSchema }),
    StynxPlatformPipelineModule.forRoot({}),
    StynxBackendAuthModule.forRoot({ jwksUrl: '...' }),
    StynxBackendAuditModule.forRoot({}),
  ],
})
export class AppModule {}
```

Adds authenticated requests with audit-event emission on mutating endpoints.

### Example 3 — full stack

See the Quick start above.

## Common pitfalls

- **Importing `StynxPlatformPipelineModule` after a feature module** — guards/interceptors register as `APP_GUARD`/`APP_INTERCEPTOR` and must be visible globally. Always import platform-pipeline at `AppModule`.
- **Mixing `@stynx-nyx/backend` submodules with direct `@stynx-nyx/<pkg>` imports** — both can coexist, but you'll have to manually reconcile DI bindings. Pick one approach per concern.
- **`rateLimit: false` + a `@RateLimit()` decorator** — the decorator is registered but the guard is not, so the rate-limit is silently disabled. The decorator becomes a no-op.

## Related packages

Every backend submodule wraps a corresponding `@stynx-nyx/<pkg>`:

- [`@stynx-nyx/auth`](/docs/packages/auth/) ← `backend/auth`
- [`@stynx-nyx/idempotency`](/docs/packages/idempotency/) ← `backend/idempotency`
- [`@stynx-nyx/ratelimit`](/docs/packages/ratelimit/) ← `backend/rate-limit`
- [`@stynx-nyx/audit`](/docs/packages/audit/) ← `backend/audit`
- [`@stynx-nyx/data`](/docs/packages/data/) ← `backend/db-context`
- [`@stynx-nyx/storage`](/docs/packages/storage/) ← `backend/storage`

Plus:

- [`@stynx-nyx/core`](/docs/packages/core/) — the foundation `StynxCoreModule` you mount first.
- [`@stynx-nyx/contracts`](/docs/packages/contracts/) — re-exported by `@stynx-nyx/backend` for convenience.

## TypeDoc reference

Full symbol-level API: [`/docs/api-reference/stynx-backend/`](/docs/api-reference/stynx-backend/)

<!-- stynx:generated-dependencies:start -->

## Generated dependency reference

This section is generated from `package.json`. Run `pnpm package-readmes:write` to update it.

### Runtime dependencies

- `@stynx-nyx/contracts`: `workspace:*`
- `@stynx-nyx/core`: `workspace:*`
- `@stynx-nyx/data`: `workspace:*`
- `@stynx-nyx/idempotency`: `workspace:*`
- `@stynx-nyx/integration-adapter`: `workspace:*`
- `@stynx-nyx/ratelimit`: `workspace:*`

### Optional dependencies

_None._

### Peer dependencies

- `@nestjs/common`: `^11.1.19`
- `@nestjs/core`: `^11.1.19`
- `reflect-metadata`: `^0.2.2`
- `rxjs`: `^7.8.2`

### Development-only dependencies

- `@nestjs/testing`: `^11.1.26`
- `@types/node`: `24.13.4`

<!-- stynx:generated-dependencies:end -->
