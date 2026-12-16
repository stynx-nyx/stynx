# @stynx-nyx/backend

## 3.2.0

### Patch Changes

- @stynx-nyx/contracts@3.2.0
- @stynx-nyx/core@3.2.0
- @stynx-nyx/data@3.2.0
- @stynx-nyx/idempotency@3.2.0
- @stynx-nyx/integration-adapter@3.2.0
- @stynx-nyx/ratelimit@3.2.0

## 3.1.0

### Patch Changes

- b8d6cfd: Require the patched Zod 4.6.6 runtime in packages that depend on Zod and refresh the fixed package group with the dependency security remediation. Update workspace dependency overrides within their existing majors for body-parser, fast-uri, multer, serialize-javascript, and undici.
- aa3ea03: 3.1.0: consumer defect fixes for the DETRAN and TEAT adopters, and the minor that carries S10 SM-05/SM-12 (see `s10-sm05-sm12-app-guc-boundaries.md`).

  - `@stynx-nyx/idempotency`: `replayableStatus`, `persistClientErrors` and `fingerprintMismatchStatus` options. Defaults are unchanged; `persistClientErrors: false` lets a corrected retry run after a 4xx, and `fingerprintMismatchStatus: 409` answers key reuse with a different body as a conflict.
  - `@stynx-nyx/auth`: `StynxAuthGuard` answers 403 `TENANT_ACCESS_DENIED` for a token whose `tenant_id` has no platform tenant (#428), through the cached `TenantDirectory` port (`STYNX_TENANT_DIRECTORY`, `DatabaseTenantDirectory`, `tenantDirectory` option; `null` disables it). Cognito and STYNX JWT `audience` accept `string | readonly string[]`.
  - `@stynx-nyx/core`: exports `STYNX_PUBLIC_ROUTE`; `@stynx-nyx/auth` re-exports it under the same name.
  - `@stynx-nyx/health`: `/healthz` and `/readyz` are public under a global `StynxAuthGuard` (#429).
  - `@stynx-nyx/i18n`: locale resolution no longer turns an id-less probe into a 500 (#424).
  - `@stynx-nyx/angular-i18n`: `stynxIntlDate` formats `YYYY-MM-DD` as a civil date in every time zone; impossible dates render empty.
  - `@stynx-nyx/cli`: `stynx migrate status|up|down|redo --migrations-dir`, falling back to the installed `@stynx-nyx/data` platform migrations (#423).
  - `@stynx-nyx/backend`: `AuthContextGuard` honours `@Public()` and answers `InvalidCredentialError` with 401.
  - `@stynx-nyx/health`: `readinessDetails: 'omit'` keeps a public failing `/readyz` to `{ status: 'error' }`.
  - `@stynx-nyx/core`: opt-in `requestId.mintWhenAbsent` mints a UUIDv7 request id for listed routes whose callers cannot send `X-Request-Id`.
  - `@stynx-nyx/idempotency`: `fingerprintMismatchCode` adds a consumer error code to the key-reuse error body.

- Updated dependencies [b8d6cfd]
- Updated dependencies [aa3ea03]
  - @stynx-nyx/contracts@3.1.0
  - @stynx-nyx/core@3.1.0
  - @stynx-nyx/data@3.1.0
  - @stynx-nyx/idempotency@3.1.0
  - @stynx-nyx/integration-adapter@3.1.0
  - @stynx-nyx/ratelimit@3.1.0

## 3.0.0

### Patch Changes

- Updated dependencies [4a35f0b]
  - @stynx-nyx/core@3.0.0
  - @stynx-nyx/data@3.0.0
  - @stynx-nyx/ratelimit@3.0.0
  - @stynx-nyx/idempotency@3.0.0
  - @stynx-nyx/contracts@3.0.0
  - @stynx-nyx/integration-adapter@3.0.0

## 1.6.2

### Patch Changes

- Updated dependencies [ea81001]
  - @stynx-nyx/contracts@1.6.2
  - @stynx-nyx/idempotency@1.6.2
  - @stynx-nyx/ratelimit@1.6.2
  - @stynx-nyx/core@1.6.2
  - @stynx-nyx/data@1.6.2
  - @stynx-nyx/integration-adapter@1.6.2

## 1.6.1

### Patch Changes

- @stynx-nyx/contracts@1.6.1
- @stynx-nyx/core@1.6.1
- @stynx-nyx/data@1.6.1
- @stynx-nyx/idempotency@1.6.1
- @stynx-nyx/integration-adapter@1.6.1
- @stynx-nyx/ratelimit@1.6.1

## 1.6.0

### Patch Changes

- Updated dependencies [d3a9e9d]
  - @stynx-nyx/data@1.6.0
  - @stynx-nyx/ratelimit@1.6.0
  - @stynx-nyx/idempotency@1.6.0
  - @stynx-nyx/contracts@1.6.0
  - @stynx-nyx/core@1.6.0
  - @stynx-nyx/integration-adapter@1.6.0

## 1.5.7

### Patch Changes

- Updated dependencies [64e3d08]
  - @stynx-nyx/data@1.5.7
  - @stynx-nyx/idempotency@1.5.7
  - @stynx-nyx/ratelimit@1.5.7
  - @stynx-nyx/contracts@1.5.7
  - @stynx-nyx/core@1.5.7
  - @stynx-nyx/integration-adapter@1.5.7

## 1.5.6

### Patch Changes

- @stynx-nyx/contracts@1.5.6
- @stynx-nyx/core@1.5.6
- @stynx-nyx/data@1.5.6
- @stynx-nyx/idempotency@1.5.6
- @stynx-nyx/integration-adapter@1.5.6
- @stynx-nyx/ratelimit@1.5.6

## 1.5.5

### Patch Changes

- @stynx-nyx/contracts@1.5.5
- @stynx-nyx/core@1.5.5
- @stynx-nyx/data@1.5.5
- @stynx-nyx/idempotency@1.5.5
- @stynx-nyx/integration-adapter@1.5.5
- @stynx-nyx/ratelimit@1.5.5

## 1.5.4

### Patch Changes

- @stynx-nyx/contracts@1.5.4
- @stynx-nyx/core@1.5.4
- @stynx-nyx/data@1.5.4
- @stynx-nyx/idempotency@1.5.4
- @stynx-nyx/integration-adapter@1.5.4
- @stynx-nyx/ratelimit@1.5.4

## 1.5.3

### Patch Changes

- Updated dependencies [59d04a7]
- Updated dependencies [47426a6]
- Updated dependencies [d98960b]
  - @stynx-nyx/data@1.5.3
  - @stynx-nyx/idempotency@1.5.3
  - @stynx-nyx/ratelimit@1.5.3
  - @stynx-nyx/contracts@1.5.3
  - @stynx-nyx/core@1.5.3
  - @stynx-nyx/integration-adapter@1.5.3

## 1.5.2

### Patch Changes

- @stynx-nyx/ratelimit@1.5.2
- @stynx-nyx/contracts@1.5.2
- @stynx-nyx/core@1.5.2
- @stynx-nyx/data@1.5.2
- @stynx-nyx/idempotency@1.5.2
- @stynx-nyx/integration-adapter@1.5.2

## 1.5.1

### Patch Changes

- 8e09a90: Expose a per-statement deadline for transactional commands, add tenant-scoped
  outbox dispatch and ACK under application RLS, and improve signature trust
  classification for authentic unsupported PDF cross references and OCSP errors.
- Updated dependencies [8e09a90]
  - @stynx-nyx/data@1.5.1
  - @stynx-nyx/idempotency@1.5.1
  - @stynx-nyx/ratelimit@1.5.1
  - @stynx-nyx/contracts@1.5.1
  - @stynx-nyx/core@1.5.1
  - @stynx-nyx/integration-adapter@1.5.1

## 1.5.0

### Minor Changes

- c6ddb66: Add opt-in global authorization with trusted tenant context, configurable
  targets and denial envelopes, and case-insensitive hierarchical permission
  grants in the backend and Angular auth package. Add atomic per-tenant session
  policy, verified strong-factor handling, atomic tenant switch, and a bounded
  Redis readiness indicator. The fixed STYNX package group advances together.

  Consumers using `StynxAuthorizationModule.forRoot({ global: true })` must
  register their authentication `APP_GUARD` first. Session policy remains off by
  default; every custom session store must implement the atomic
  `createWithPolicy` operation before upgrade, even when the policy is off,
  because tenant switching always needs an atomic transition. The
  session readiness indicator composes with the health module. See
  `docs/framework/contracts/authorization-session-1.5.md` for the real symbols
  and migration behavior.

- 138f7f0: Add a scoped NestJS SSE stream service with explicit per-tick request context,
  cursor replay, bounded connection and payload handling, and observability.
  Add an Angular SSE client using the normal HTTP interceptors, controlled
  reconnection and polling, session and tenant lifecycle, and public test
  doubles. The fixed STYNX package group advances together.

  Consumers supply an RLS-scoped event source and a session-active Signal;
  configure `StynxEventStreamModule.forRoot({ contextRunner })` with a lazy
  adapter to the concrete data `Database` on the server and
  `provideStynxEventStream(...)` in Angular. The real public
  symbols and full wiring are documented in
  `packages/backend/README.md#server-sent-events`,
  `packages-web/angular/README.md#server-sent-events`, and
  `docs/framework/contracts/sse-1.5.md`.

- 2a94cac: Initialize one request context before guards, add explicit public tenant routes with Host-based tenant selection and optional verified authentication, and reject conflicting tenant sources. The fixed STYNX package group advances together.

  Backend migration: replace application-specific public request seeds and global interceptor-order patches with `StynxTenancyModule.forRoot({ publicTenant: { resolveHost, actorId } })` and `@PublicTenantRoute()`. Keep the application's Host allow-list and configure proxy Host forwarding explicitly. The nominal `actorId` must be a valid UUID. Remove DETRAN prototype helpers `patchTenantContextInterceptorOrdering`, `seedPortalPublicRequest`, `request.portalPublic`, and `portalRequestHostStorage` after adopting this API.

- 7eec2d7: Add a transactional HTTP command boundary that commits an audit event and a durable idempotent response with the domain mutation in one tenant-scoped app-role transaction. The fixed STYNX package group advances together.

  Apply platform migration `0020_transactional_commands.sql` before enabling command routes. Configure a real `stynx_app` connection for the application pool; the command boundary checks the live database role, tenant and actor. Install `StynxTransactionalCommandModule.forRoot({ auditSink })` and mark protected routes with the built-in STYNX auth guard, `@TransactionalCommand()`, transactional `@Idempotent()` and transactional `@Audit()`. Public tenant commands require `StynxTenancyModule` and `@PublicTenantRoute()`.

  Migration 0020 revokes direct `audit.write` execution from `PUBLIC` and
  `stynx_app`. Legacy `AuditSqlSink` deployments using
  `audit_write_function` on unmarked routes must use an owner-role connection;
  the transactional command boundary uses the restricted
  `audit.write_command_event` wrapper on its app-role connection.

  Committed responses replay the exact JSON bytes, status, `location`, `retry-after`, `cache-control` and `etag` headers. Do not put cookies or per-request headers in a committed response. An unselected successful status commits the domain change and audit event while clearing its key; an unselected error rolls back. Legacy idempotency behavior remains available on routes without the transactional command marker.

  CTG5 command rejections now follow the STYNX error envelope with `statusCode`,
  `errorCode`, fixed public `message`, `requestId` matching `X-Request-Id`, and
  `retryable`; key conflicts include `details: { key }`. The default mismatch
  code is `IDEMPOTENCY:CONFLICT:duplicate-key`, and configured `mismatchCode`
  values must match the schema's `errorCode` pattern. Invalid module options or
  marked route metadata fail during bootstrap. Migrate pre-release CTG5 clients
  from `code`/`context` to `errorCode`/`details`. Existing data-layer errors,
  legacy idempotency 422 responses, and consumer-chosen response bytes are
  unchanged.

- 8a800c2: Add raw-body HMAC webhook verification with atomic replay protection, a Nest
  guard that clears unverified identity, an injectable clock, a tenant business
  calendar using host-provided timezones and holidays, and opt-in Angular
  idempotency keys for marked commands. The fixed STYNX package group advances
  together.

  Consumers must send `sha256=` prefixed signatures, provide a shared replay
  store, and configure Nest raw-body capture. Business-day deadlines end at the
  exclusive start of the following local civil date; hosts must supply their own
  tenant-scoped holiday data.

  Angular consumers register `provideStynxIdempotency()` once with
  `withInterceptorsFromDi()` and mark each mutating request explicitly. Body
  hashing requires a plain JSON object or array; existing idempotency headers
  remain authoritative.

- 5aea8af: Add strong revision `If-Match` parsing, method-scoped 428/412 law errors and
  successful-response ETags to Nest routes. Add Angular error classification and
  banner handling, an accessible localized shell, and published auth, i18n and
  transaction testing helpers. The fixed STYNX package group advances together.

  Apply `@RequireIfMatch()` and `@IfMatchRevision()` to revision-protected methods;
  the consumer still performs the atomic revision check and throws
  `PreconditionFailedError` on a stale value. Add `@RevisionETag()` only when the
  successful body has a safe integer `revision`. For transactional commands,
  validate that revision before the command commits. Install app-owned i18n
  catalogs and provide tenant-qualified shell theme storage keys when a shared
  browser can switch tenants.

### Patch Changes

- Updated dependencies [c6ddb66]
- Updated dependencies [42bbb43]
- Updated dependencies [2a94cac]
- Updated dependencies [7eec2d7]
- Updated dependencies [8a800c2]
  - @stynx-nyx/contracts@1.5.0
  - @stynx-nyx/data@1.5.0
  - @stynx-nyx/core@1.5.0
  - @stynx-nyx/idempotency@1.5.0
  - @stynx-nyx/integration-adapter@1.5.0
  - @stynx-nyx/ratelimit@1.5.0

## 1.5.0-rc.3

### Minor Changes

- c6ddb66: Add opt-in global authorization with trusted tenant context, configurable
  targets and denial envelopes, and case-insensitive hierarchical permission
  grants in the backend and Angular auth package. Add atomic per-tenant session
  policy, verified strong-factor handling, atomic tenant switch, and a bounded
  Redis readiness indicator. The fixed STYNX package group advances together.

  Consumers using `StynxAuthorizationModule.forRoot({ global: true })` must
  register their authentication `APP_GUARD` first. Session policy remains off by
  default; every custom session store must implement the atomic
  `createWithPolicy` operation before upgrade, even when the policy is off,
  because tenant switching always needs an atomic transition. The
  session readiness indicator composes with the health module. See
  `docs/framework/contracts/authorization-session-1.5.md` for the real symbols
  and migration behavior.

### Patch Changes

- Updated dependencies [c6ddb66]
  - @stynx-nyx/contracts@1.5.0-rc.3
  - @stynx-nyx/idempotency@1.5.0-rc.3
  - @stynx-nyx/ratelimit@1.5.0-rc.3

## 1.5.0-rc.2

### Minor Changes

- 138f7f0: Add a scoped NestJS SSE stream service with explicit per-tick request context,
  cursor replay, bounded connection and payload handling, and observability.
  Add an Angular SSE client using the normal HTTP interceptors, controlled
  reconnection and polling, session and tenant lifecycle, and public test
  doubles. The fixed STYNX package group advances together.

  Consumers supply an RLS-scoped event source and a session-active Signal;
  configure `StynxEventStreamModule.forRoot({ contextRunner })` with a lazy
  adapter to the concrete data `Database` on the server and
  `provideStynxEventStream(...)` in Angular. The real public
  symbols and full wiring are documented in
  `packages/backend/README.md#server-sent-events`,
  `packages-web/angular/README.md#server-sent-events`, and
  `docs/framework/contracts/sse-1.5.md`.

### Patch Changes

- @stynx-nyx/contracts@1.5.0-rc.2
- @stynx-nyx/idempotency@1.5.0-rc.2
- @stynx-nyx/ratelimit@1.5.0-rc.2

## 1.5.0-rc.1

### Minor Changes

- 2a94cac: Initialize one request context before guards, add explicit public tenant routes with Host-based tenant selection and optional verified authentication, and reject conflicting tenant sources. The fixed STYNX package group advances together.

  Backend migration: replace application-specific public request seeds and global interceptor-order patches with `StynxTenancyModule.forRoot({ publicTenant: { resolveHost, actorId } })` and `@PublicTenantRoute()`. Keep the application's Host allow-list and configure proxy Host forwarding explicitly. The nominal `actorId` must be a valid UUID. Remove DETRAN prototype helpers `patchTenantContextInterceptorOrdering`, `seedPortalPublicRequest`, `request.portalPublic`, and `portalRequestHostStorage` after adopting this API.

### Patch Changes

- Updated dependencies [2a94cac]
  - @stynx-nyx/contracts@1.5.0-rc.1
  - @stynx-nyx/idempotency@1.5.0-rc.1
  - @stynx-nyx/ratelimit@1.5.0-rc.1

## 1.4.0

### Minor Changes

- 1565d4e: Adopt DEVAI 1.5.0 and its release profile 1.4.0, keeping mutation testing as
  optional manual hardening outside all CI, acceptance, and publication gates.

### Patch Changes

- Updated dependencies [1565d4e]
  - @stynx-nyx/contracts@1.4.0
  - @stynx-nyx/idempotency@1.4.0
  - @stynx-nyx/ratelimit@1.4.0

## 1.3.1

### Patch Changes

- 773ad90: Release tooling: the 1.3.0 CHANGELOG sections list sibling packages as `@2.0.0` under "Updated dependencies"; Changesets' peer-dependency inference had computed 2.0.0 before the version was corrected to 1.3.0 by hand. The references now read `@1.3.0`. The workspace `version-packages` script applies the fixed-group version rule from now on (the highest bump a changeset declares for a group member; a peer-inferred major is corrected in manifests and changelogs). No public API or runtime behaviour changes.
- Updated dependencies [773ad90]
  - @stynx-nyx/contracts@1.3.1
  - @stynx-nyx/idempotency@1.3.1
  - @stynx-nyx/ratelimit@1.3.1

## 1.3.0

### Minor Changes

- 1946efc: Angular 22. The Angular packages are built with @angular/compiler-cli 22.1.6, ng-packagr 22.1 and TypeScript 6.0.3, and their peer ranges move from `>=20.3.0 <22` to `>=22.0.0 <23`. Owner decision 2026-09-12: this ships as the 1.3.0 line. **1.3.x requires Angular 22**; applications on Angular 20 or 21 must stay on 1.2.x. Backend packages in the fixed group are re-released unchanged.

  The published declaration files of nine Angular packages also change: the previous ng-packagr 21 / TypeScript 5.9 toolchain dropped `| null` and `| undefined` from emitted generic type arguments (for example `Signal<ErrorBannerState>` where the source declares `Signal<ErrorBannerState | null>`, `InjectionToken<AuthProvider>` for `InjectionToken<AuthProvider | null>`). Angular 22 emits the types as written in the sources. Consumers that relied on the narrower, incorrect declarations will see new strict-null errors; the runtime behaviour is unchanged.

### Patch Changes

- a56760d: Dependency round 2026-09 (part 2): NestJS 11.2.3 workspace-wide (test and reference dependencies; peer ranges unchanged), AWS SDK 3.1068+, nestjs-cls 6.2.1, intl-messageformat 11.2.8, and the shared toolchain (eslint 10.5, typescript-eslint 8.61, swc 1.15.41, turbo 2.9.18, prettier 3.8.4, knip 6.16, typedoc-plugin-markdown 4.12, Docusaurus 3.10.2, react 19.2.7). No public API or runtime behaviour changes.
- e45bfb9: Dependency round 2026-09 (part 3, tooling majors): @types/node 24.13.4 across the publishable packages (tracking the Node 24 engine pin), testcontainers 12, commander 15 (ESM-only; consumed via require(esm) on Node 24), commitlint 21, lint-staged 17, eslint-plugin-jsdoc 63. No public API or runtime behaviour changes.
- e639fa0: Dependency round 2026-09: rebuild the Angular libraries with @angular/compiler-cli 21.2.20 (partial-compilation output embeds the compiler version), and advance the workspace advisory overrides (js-yaml 3.15.2/4.3.2, multer 2.3.0, svgo 3.3.5, smol-toml 1.7.1). No public API or runtime behaviour changes.
- 9df17e7: node-redis 5 -> 6 in @stynx-nyx/auth, idempotency, ratelimit, sessions and testing. The four Redis-backed stores now create their clients with `RESP: 2` explicitly, so the wire protocol, reply shapes and the Redis server requirement are exactly as in 1.2.x (node-redis 6 defaults to RESP3, which would otherwise require Redis >= 6 on the server side). Switching STYNX to RESP3 is a separate, documented decision. No public API or runtime behaviour changes.
- 1b41c89: Dependency round 2026-09 (test runner): the workspace test runner moves from vitest 3.2.7 to vitest 4.1.11 with @vitest/coverage-v8 4.1.11. Test-only change: the shared Vitest base config adopts the Vitest 4 pool options (`maxWorkers: 1` + `isolate: false` replaces `poolOptions.threads.singleThread`; `minWorkers` is dropped) with the same single-thread and per-file-fork behaviour, pins each package's coverage population to its own directory (Vitest 4 otherwise lets a sibling package whose directory name extends the current one leak into the report), and constructor mocks in four specs move to `function` implementations. Coverage thresholds are unchanged; the more accurate Vitest 4 remapping exposed previously uncounted gaps, which are closed by additional unit tests. No public API or runtime behaviour changes.
- Updated dependencies [1946efc]
- Updated dependencies [a56760d]
- Updated dependencies [e45bfb9]
- Updated dependencies [e639fa0]
- Updated dependencies [9df17e7]
- Updated dependencies [1b41c89]
  - @stynx-nyx/contracts@1.3.0
  - @stynx-nyx/idempotency@1.3.0
  - @stynx-nyx/ratelimit@1.3.0

## 1.2.0

### Unified Version Rebaseline

- Advance the canonical STYNX 1.x line to exact version 1.2.0 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.1.1

### Unified Version Rebaseline

- Re-establish the canonical STYNX 1.x line at exact version 1.1.1 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.0.0

### Patch Changes

- @stynx-nyx/idempotency@1.0.0
- @stynx-nyx/ratelimit@1.0.0
- @stynx-nyx/contracts@1.0.0

## 0.5.0

### Unified Version Rebaseline

- Align the STYNX root workspace and every public package on the shared 0.5.0 release line without changing runtime behavior or public contracts.

## 1.0.5

### Patch Changes

- @stynx-nyx/idempotency@1.0.4
- @stynx-nyx/ratelimit@1.0.5

## 1.0.4

### Patch Changes

- @stynx-nyx/ratelimit@1.0.4

## 1.0.3

### Patch Changes

- cc0f53e: License and authorship metadata in manifests: SPDX `license: "BUSL-1.1"` and
  `author: "Antonio Augusto Russo <aarusso@nyxk.com.br>"` added to every
  publishable package.json. No runtime changes.
- Updated dependencies [cc0f53e]
  - @stynx-nyx/contracts@1.0.3
  - @stynx-nyx/idempotency@1.0.3
  - @stynx-nyx/ratelimit@1.0.3

## 1.0.2

### Patch Changes

- 41a2a8b: Relicense: per-package LICENSE pointer files now reference the Business
  Source License 1.1 (see the repository LICENSE for parameters); package
  manifests and tarballs pick the new license text up from this release.
- Updated dependencies [41a2a8b]
  - @stynx-nyx/contracts@1.0.2
  - @stynx-nyx/idempotency@1.0.2
  - @stynx-nyx/ratelimit@1.0.2

## 1.0.1

### Patch Changes

- Updated dependencies [928d2fa]
  - @stynx-nyx/contracts@1.0.1
  - @stynx-nyx/idempotency@1.0.1
  - @stynx-nyx/ratelimit@1.0.1

## 1.0.0

### Major Changes

- 8f6df55: Prepare the first `1.0.0` release line across every publishable STYNX and legacy compatibility package.

### Patch Changes

- Updated dependencies [8f6df55]
  - @stynx-nyx/idempotency@1.0.0
  - @stynx-nyx/ratelimit@1.0.0
  - @stynx-nyx/contracts@1.0.0
