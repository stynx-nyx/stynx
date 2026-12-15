# `@stynx-nyx/auth` — JWT verification, principal attachment, permission-cached authZ

`@stynx-nyx/auth` is STYNX's authentication + authorization substrate. It verifies JWTs (Cognito or generic), maps claims to the canonical `Principal` shape, attaches the principal to the request frame via `@stynx-nyx/core`'s `RequestContextMutator`, exposes permission-based guards (`StynxAuthGuard`, `PermissionGuard`), and caches resolved permissions per-principal (in-memory or Redis backend) so authorization checks stay fast. Route decorators (`@Public`, `@System`, `@ReadOnly`, `@Permission`) let you mark each endpoint's policy declaratively.

## Purpose

Authentication + authorization in NestJS apps usually starts simple (a single Bearer-token guard) and grows tangled: multiple verifiers (Cognito + service-to-service tokens), permission resolution that needs caching, route policy expressed as decorators that the guard reads, and a request-context bridge so downstream services see who they're acting for. `@stynx-nyx/auth` consolidates all of this with a single `StynxAuthModule.forRoot()` plus opt-in decorators.

You reach for `@stynx-nyx/auth` when your STYNX app needs ANY authenticated endpoint, or when you're integrating against AWS Cognito (or a generic JWT issuer) and want the principal extraction + permission cache + guard wiring as a unit. The `actor-context.interceptor` populates `RequestContext` with the resolved principal so every other `@stynx-nyx/*` package (tenancy, audit, idempotency) sees the right actor.

What it does NOT do: it does not issue tokens (use Cognito or another IdP). It does not own admin endpoints for users/roles/groups (those live in `@stynx-nyx/backend`'s `identity-admin` submodule). It does not enforce tenant scoping beyond reading a tenant claim — `@stynx-nyx/tenancy` is what binds the resolved tenant to RLS-aware queries.

## Audience

NestJS backend developers wiring authentication for the first time, OR replacing an existing ad-hoc verifier with something that integrates cleanly with the rest of STYNX. Typical scenario: a new endpoint added to a STYNX-based app needs to be protected; you decorate with `@Permission('orders:read')` and `StynxAuthModule` does the rest.

## Install

```bash
pnpm add @stynx-nyx/auth
```

**Dependencies and version ranges:** see [Generated dependency reference](#generated-dependency-reference).

**Node:** 24.x.

## STYNX 1.5.0 session exchange

`StynxAuthModule.forRoot(options)` accepts `cognito`, `stynx`,
`redis`, and `permissions` options; see the exported
`StynxAuthModuleOptions` type. The actual session endpoints are
`POST /sessions`, `POST /sessions/switch`, and
`POST /sessions/logout`. Session creation validates a Cognito **access**
token and passes its verified claims to `SessionService`. Configure
`StynxSessionsModule.forRoot({ strongFactor: { claimName,
acceptedValues } })` with a claim that your Cognito access token actually
contains. In particular, `amr` or `acr` may be absent; if the chosen
claim has no accepted value, session creation fails with HTTP 403
`STRONG_FACTOR_REQUIRED`. A `singleSession: { mode: 'reject-new' }`
conflict returns HTTP 409 `SESSION_CONFLICT`. Request body `deviceMeta`
never supplies factor proof.

The sessions package now requires every custom `SessionStore` to
implement atomic `createWithPolicy` before upgrade, including hosts
using the default `singleSession.mode: 'off'`. The service validates this
at module startup because tenant switching always uses an atomic
transition. For a bounded Redis readiness probe, compose
`createSessionStoreReadinessIndicator` from
`@stynx-nyx/sessions` with the existing health module.

## Authorization from verified-token claims (S-12)

`StynxAuthGuard` decides authorization from the verified STYNX bearer token
alone. On the request path it verifies the JWT (signature against the JWKS,
issuer, audience, `exp`, `nbf`), requires the `sub`, `sid`, `tenant_id`, `exp`,
`perms` and `roles` claims, and checks `sid` against the in-memory
`SessionRevocationList` from `@stynx-nyx/sessions`. It reads no session record,
`PermissionCache` or Redis key; its only lookup is the cached tenant existence
check described below. `request.principal.permissions` and
`request.principal.roles` are the token's `perms` and `roles` claims, so
`PermissionGuard`, `@RequirePermissions` and `@RequireRoles` (all/any) evaluate
claims only.

- **Minting.** `StynxAuthModule` registers `StynxSessionClaimsResolver` as the
  sessions `STYNX_SESSION_CLAIMS_RESOLVER`. `SessionService.create` and
  `SessionService.refresh` call it, so every access token carries the effective
  permission keys (wildcards expanded) and role keys of the active membership.
  A subject without an active membership in the tenant gets no session.
- **Refusals.** A token without `perms` or `roles` (for example one minted
  before this change) is refused with 401. It is not looked up. Clients obtain a
  new token through refresh.
- **Permission changes** take effect when the token is next refreshed, within
  the access-token TTL (`timeouts.accessSeconds`, default 10 minutes). To remove
  access immediately, revoke the session.
- **Revocation** combines the short TTL with the session revocation list
  described in the `@stynx-nyx/sessions` README. A revoked `sid` is refused with 401. If the store-backed list has not been refreshed within its staleness
  bound, the guard fails closed with 503.
- **Token size.** `perms` holds the expanded permission set. Keep grants
  coarse enough that the bearer header stays within proxy limits.

`PermissionCache` and its backends stay exported for inspection endpoints and
existing callers. The guard does not use them.

## Tenant existence check

A verified token can still name a `tenant_id` that is no tenant of the platform
(stynx-nyx/stynx#428). `StynxAuthGuard` refuses such a token with **403**
`TENANT_ACCESS_DENIED` before it attaches any principal, instead of letting the
handler fail later with 404 or a 500 foreign-key error. On an optional
`@PublicTenantRoute`, the token is ignored and the request is served nominally,
as for a revoked session.

- **Port.** The guard asks the `TenantDirectory` provided under
  `STYNX_TENANT_DIRECTORY` (`exists({ tenantId, actorId })`).
- **Default.** `StynxAuthModule.forRoot` provides `DatabaseTenantDirectory` when
  `@stynx-nyx/data`'s `Database` is available. It reads `tenancy.tenants` in a
  read-only `app`-role transaction scoped to the looked-up tenant, so the
  table's isolation policy shows at most that row. An id that is not a UUID is
  answered "unknown" without a query. Without `Database`, there is no check.
- **Override.** `forRoot({ tenantDirectory })` replaces the default with your
  own directory; `tenantDirectory: null` turns the check off.
- **Cache.** Each guard instance caches answers in memory per tenant: known for
  60 s, unknown for 5 s, at most 10 000 entries (oldest evicted first).
  Concurrent misses for one tenant share one lookup. The directory is therefore
  consulted on a cache miss, not on every request. A directory failure
  propagates (it is not cached and not read as "unknown").
- **Scope.** The check is existence only. Tenant lifecycle state (`suspended`,
  `archived`) and membership stay with `@stynx-nyx/tenancy`'s
  `TenantContextInterceptor`.

## Audience lists

`cognito.audience` and `stynx.audience` (and `CognitoTokenVerifier`'s
`audience`) accept a string or a non-empty list of strings. With a list, a token
is accepted when its `aud` claim (a string or a list) names any listed audience;
for `CognitoTokenVerifier`, `client_id` and `azp` also count. Use a list when
several Cognito app clients call the same API. The string form keeps its
previous behavior. An empty list or a blank entry is a configuration error.

## Public routes outside this package

`STYNX_PUBLIC_ROUTE` is defined in `@stynx-nyx/core` and re-exported here under
the same name, so packages that do not depend on `@stynx-nyx/auth` can mark a
route public with `SetMetadata(STYNX_PUBLIC_ROUTE, true)`; the guards honour it
exactly like `@Public()`.

## Legacy configuration examples

The examples below describe an earlier STYNX API. Use the exported
1.5.0 option types and endpoint names above for new integrations.

## Quick start

```ts
// src/app.module.ts
import { Module } from '@nestjs/common';
import { StynxCoreModule } from '@stynx-nyx/core';
import { StynxAuthModule } from '@stynx-nyx/auth';

@Module({
  imports: [
    StynxCoreModule.forRoot({ appName: 'my-app', schema: ConfigSchema }),
    StynxAuthModule.forRoot({
      verifier: 'cognito',
      cognito: {
        userPoolId: 'us-east-1_abc123',
        clientId: 'xxxxxx',
        tokenUse: 'access',
      },
      permissionCache: { kind: 'in-memory', ttlMs: 60_000 },
    }),
  ],
})
export class AppModule {}
```

```ts
// src/orders/orders.controller.ts
import { Controller, Get, Post } from '@nestjs/common';
import { Permission, Public, ReadOnly } from '@stynx-nyx/auth';

@Controller('orders')
export class OrdersController {
  @Get('public-info')
  @Public()
  publicInfo() {
    /* no auth required */
  }

  @Get()
  @Permission('orders:read')
  @ReadOnly()
  list() {
    /* requires orders:read */
  }

  @Post()
  @Permission('orders:create')
  create() {
    /* requires orders:create */
  }
}
```

`StynxAuthGuard` is registered globally as `APP_GUARD`; the decorators set route metadata it reads.

## Public API surface

### Modules

| Export            | Signature                             | Description                                                                                        |
| ----------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `StynxAuthModule` | `.forRoot(options: StynxAuthOptions)` | Registers the auth controller, guard, interceptor, permission cache backend, JWT verifier. Global. |

### Services / Injectables

| Export                           | Description                                                                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `StynxAuthService`               | High-level auth ops: exchange Cognito token for a STYNX session, resolve principal, refresh permissions.                               |
| `StynxAuthGuard`                 | Global `CanActivate`. Verifies Bearer token, builds the principal from its claims only (S-12), rejects with 401 if invalid or revoked. |
| `StynxSessionClaimsResolver`     | Resolves the `perms`/`roles` claims minted into session tokens (issuance only, never per request).                                     |
| `PermissionGuard`                | Checks `@Permission(...)` metadata against the cached principal permissions; throws 403 if missing.                                    |
| `PermissionCache`                | The permission cache façade (backed by in-memory or Redis).                                                                            |
| `PermissionCacheMetrics`         | Hit/miss/eviction counters.                                                                                                            |
| `PermissionQueryService`         | Programmatic permission lookups (rare; useful in cron jobs / system contexts).                                                         |
| `EffectiveHashComputer`          | Hashes the principal's effective permission set for cache invalidation.                                                                |
| `InMemoryPermissionCacheBackend` | Default permission cache backend.                                                                                                      |
| `RedisPermissionCacheBackend`    | Redis-backed cache backend (multi-instance deployments).                                                                               |
| `CognitoAdminAdapter`            | AWS Cognito admin operations. Consumed by the `backend/identity-admin` submodule.                                                      |
| `CognitoTokenVerifier`           | Wraps `aws-jwt-verify` for Cognito access tokens.                                                                                      |
| `CognitoJwtValidator`            | Lower-level validator.                                                                                                                 |
| `StynxJwtValidator`              | Generic-JWT validator alternative.                                                                                                     |
| `ActorContextInterceptor`        | Populates `RequestContext` after the guard accepts.                                                                                    |

### Decorators

| Export             | Targets           | Description                                                          |
| ------------------ | ----------------- | -------------------------------------------------------------------- |
| `@Public()`        | Methods + classes | Mark the route as not requiring auth.                                |
| `@System()`        | Methods + classes | System-context route (typically internal endpoints invoked by cron). |
| `@ReadOnly()`      | Methods + classes | Hint for the audit interceptor: this route does not mutate.          |
| `@Permission(key)` | Methods + classes | Declare the permission required (e.g. `@Permission('orders:read')`). |

### Endpoints (`@stynx-nyx/auth` exposes 1 controller)

| Method | Path                        | Auth                | Description                                                                                    |
| ------ | --------------------------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| `POST` | `/auth/session-exchange`    | public              | Exchange a Cognito ID/access token for a STYNX session (handing off to `@stynx-nyx/sessions`). |
| `GET`  | `/auth/principal`           | bearer              | Return the currently-resolved `Principal`.                                                     |
| `GET`  | `/auth/permissions/:userId` | bearer + `iam:read` | Look up effective permissions for a user.                                                      |

### Types / Interfaces

| Export                | Description                                          |
| --------------------- | ---------------------------------------------------- |
| `StynxAuthOptions`    | `forRoot()` options.                                 |
| `RequestLike`         | Subset of the Nest `Request` the auth code consumes. |
| `SessionExchangeBody` | `POST /auth/session-exchange` request body.          |

### Tokens (decorator metadata keys)

| Export                   | Used to                                                            |
| ------------------------ | ------------------------------------------------------------------ |
| `STYNX_PUBLIC_ROUTE`     | Metadata key for `@Public()` (re-exported from `@stynx-nyx/core`). |
| `STYNX_TENANT_DIRECTORY` | Injection token of the guard's `TenantDirectory`.                  |
| `STYNX_SYSTEM_ROUTE`     | Metadata key for `@System()`.                                      |
| `STYNX_READONLY_ROUTE`   | Metadata key for `@ReadOnly()`.                                    |
| `STYNX_PERMISSION_ROUTE` | Metadata key for `@Permission()`.                                  |

## Configuration

### `StynxAuthModule.forRoot()` options

| Option            | Type                                               | Default                                            | Description                        |
| ----------------- | -------------------------------------------------- | -------------------------------------------------- | ---------------------------------- |
| `verifier`        | `'cognito' \| 'generic'`                           | `'cognito'`                                        | Which JWT verifier to wire.        |
| `cognito`         | `{ userPoolId, clientId, tokenUse }`               | required for `verifier: 'cognito'`                 | Cognito user pool config.          |
| `generic`         | `{ jwksUrl, issuer, audience }`                    | required for `verifier: 'generic'`                 | Generic JWT config.                |
| `permissionCache` | `{ kind: 'in-memory' \| 'redis'; ttlMs?; redis? }` | `{ kind: 'in-memory', ttlMs: 60_000 }`             | Permission cache backend.          |
| `principalMapper` | `(claims) => Principal`                            | `DefaultPrincipalMapper` from `@stynx-nyx/backend` | Custom claim-to-principal mapping. |

### Environment variables

The auth module doesn't read env vars itself; secrets go through your `StynxCoreModule` schema and are passed to `forRoot()`.

## Examples

### Example 1 — generic JWT (non-Cognito)

```ts
StynxAuthModule.forRoot({
  verifier: 'generic',
  generic: {
    jwksUrl: 'https://auth.example.com/.well-known/jwks.json',
    issuer: 'https://auth.example.com/',
    audience: 'stynx-api',
  },
});
```

### Example 2 — Redis permission cache for multi-instance deploys

```ts
StynxAuthModule.forRoot({
  verifier: 'cognito',
  cognito: { userPoolId: '...', clientId: '...', tokenUse: 'access' },
  permissionCache: {
    kind: 'redis',
    ttlMs: 5 * 60_000,
    redis: { host: 'redis.internal', port: 6379 },
  },
});
```

### Example 3 — custom claim mapping

```ts
StynxAuthModule.forRoot({
  verifier: 'cognito',
  cognito: {/* ... */},
  principalMapper: (claims) => ({
    id: claims.sub,
    email: claims.email,
    roles: (claims['custom:roles'] ?? '').split(','),
    permissions: (claims['custom:perms'] ?? '').split(','),
    tenants: (claims['custom:tenants'] ?? '').split(','),
    claims,
  }),
});
```

## Common pitfalls

- **Forgetting `@Public()` on the health check** — the global guard rejects unauthenticated requests, including your own probes. Mark health/readiness endpoints `@Public()`.
- **Permission cache stampede on TTL expiry** — under heavy load, many concurrent permission misses hit the cache miss path simultaneously. The Redis backend deduplicates; in-memory does not. For high-RPS apps, prefer Redis.
- **JWT clock skew rejection** — if your app's clock drifts from Cognito's, valid tokens reject as `Token used before issued at` or `Token expired`. NTP sync or set verifier clock-tolerance.
- **`@Permission` decorator without `StynxAuthModule.forRoot()`** — the decorator sets metadata but the guard isn't wired. Endpoints "appear protected" but accept anonymous traffic.
- **Tenant claim missing from JWT** — `@stynx-nyx/tenancy` reads the tenant claim; missing means tenant is `undefined`. Either require it in your principal mapper or use a `TenantResolver` with a fallback.

## Related packages

- [`@stynx-nyx/core`](/docs/packages/core/) — provides `RequestContextMutator`; this package writes the principal to the request frame.
- [`@stynx-nyx/contracts`](/docs/packages/contracts/) — defines `Principal` + `AuthVerifier`; this package implements them.
- [`@stynx-nyx/sessions`](/docs/packages/sessions/) — signs the access tokens this package's session-exchange endpoint hands off to.
- [`@stynx-nyx/tenancy`](/docs/packages/tenancy/) — reads tenant from the principal this package attaches.
- [`@stynx-nyx/idempotency`](/docs/packages/idempotency/) — uses `actorId` from the principal to scope idempotency keys.
- [`@stynx-nyx/audit`](/docs/packages/audit/) — uses `actorId` for audit-event attribution.
- [`@stynx-nyx/angular-auth`](/docs/packages-web/angular-auth/) — Angular pair: login UI + TokenInterceptor.
- [`backend/auth`](/docs/packages/backend/auth/) — the `@stynx-nyx/backend` submodule that wraps this package's wiring.

## TypeDoc reference

Full symbol-level API: [`/docs/api-reference/stynx-auth/`](/docs/api-reference/stynx-auth/)

<!-- stynx:generated-dependencies:start -->

## Generated dependency reference

This section is generated from `package.json`. Run `pnpm package-readmes:write` to update it.

### Runtime dependencies

- `@aws-sdk/client-cognito-identity-provider`: `^3.1068.0`
- `@aws-sdk/credential-providers`: `^3.1068.0`
- `@aws-sdk/types`: `^3.973.12`
- `@stynx-nyx/contracts`: `workspace:*`
- `@stynx-nyx/core`: `workspace:*`
- `@stynx-nyx/data`: `workspace:*`
- `@stynx-nyx/idempotency`: `workspace:*`
- `@stynx-nyx/sessions`: `workspace:*`
- `jose`: `^6.2.2`
- `redis`: `^6.0.0`
- `zod`: `^4.6.6`

### Optional dependencies

_None._

### Peer dependencies

- `@nestjs/common`: `^11.1.19`
- `@nestjs/core`: `^11.1.19`
- `reflect-metadata`: `^0.2.2`
- `rxjs`: `^7.8.2`

### Development-only dependencies

- `@nestjs/platform-express`: `^11.1.26`
- `@nestjs/testing`: `^11.1.26`
- `@types/node`: `24.13.4`
- `@types/supertest`: `^7.2.0`
- `supertest`: `^7.2.2`
- `ts-node`: `^10.9.2`
- `typescript`: `^6.0.3`

<!-- stynx:generated-dependencies:end -->
