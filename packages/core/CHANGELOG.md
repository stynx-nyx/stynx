# @stynx-nyx/core

## 3.2.0

## 3.1.0

### Minor Changes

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

### Patch Changes

- b8d6cfd: Require the patched Zod 4.6.6 runtime in packages that depend on Zod and refresh the fixed package group with the dependency security remediation. Update workspace dependency overrides within their existing majors for body-parser, fast-uri, multer, serialize-javascript, and undici.

## 3.0.0

### Major Changes

- 4a35f0b: SM-21: one fixed-group release, STYNX 3.0.0, carrying the template-gating rows SM-01–04, 06–08, 10 and 13–20. Backend packages are now ESM only (SM-01), which is a breaking change. `@stynx-nyx/tsconfig`, `@stynx-nyx/eslint-config` and `@stynx-nyx/migration-linter` join the fixed group as first publications, so the roster grows from 44 to 47. 2.0.0 is skipped because `@stynx-nyx/angular-profile@2.0.0` is immutable non-canonical registry history.

## 1.6.2

## 1.6.1

## 1.6.0

## 1.5.7

## 1.5.6

## 1.5.5

## 1.5.4

## 1.5.3

## 1.5.2

## 1.5.1

## 1.5.0

### Minor Changes

- 2a94cac: Initialize one request context before guards, add explicit public tenant routes with Host-based tenant selection and optional verified authentication, and reject conflicting tenant sources. The fixed STYNX package group advances together.

  Backend migration: replace application-specific public request seeds and global interceptor-order patches with `StynxTenancyModule.forRoot({ publicTenant: { resolveHost, actorId } })` and `@PublicTenantRoute()`. Keep the application's Host allow-list and configure proxy Host forwarding explicitly. The nominal `actorId` must be a valid UUID. Remove DETRAN prototype helpers `patchTenantContextInterceptorOrdering`, `seedPortalPublicRequest`, `request.portalPublic`, and `portalRequestHostStorage` after adopting this API.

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

## 1.5.0-rc.3

## 1.5.0-rc.2

## 1.5.0-rc.1

### Minor Changes

- 2a94cac: Initialize one request context before guards, add explicit public tenant routes with Host-based tenant selection and optional verified authentication, and reject conflicting tenant sources. The fixed STYNX package group advances together.

  Backend migration: replace application-specific public request seeds and global interceptor-order patches with `StynxTenancyModule.forRoot({ publicTenant: { resolveHost, actorId } })` and `@PublicTenantRoute()`. Keep the application's Host allow-list and configure proxy Host forwarding explicitly. The nominal `actorId` must be a valid UUID. Remove DETRAN prototype helpers `patchTenantContextInterceptorOrdering`, `seedPortalPublicRequest`, `request.portalPublic`, and `portalRequestHostStorage` after adopting this API.

## 1.4.0

### Minor Changes

- 1565d4e: Adopt DEVAI 1.5.0 and its release profile 1.4.0, keeping mutation testing as
  optional manual hardening outside all CI, acceptance, and publication gates.

## 1.3.1

### Patch Changes

- 773ad90: Release tooling: the 1.3.0 CHANGELOG sections list sibling packages as `@2.0.0` under "Updated dependencies"; Changesets' peer-dependency inference had computed 2.0.0 before the version was corrected to 1.3.0 by hand. The references now read `@1.3.0`. The workspace `version-packages` script applies the fixed-group version rule from now on (the highest bump a changeset declares for a group member; a peer-inferred major is corrected in manifests and changelogs). No public API or runtime behaviour changes.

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

## 1.2.0

### Unified Version Rebaseline

- Advance the canonical STYNX 1.x line to exact version 1.2.0 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.1.1

### Unified Version Rebaseline

- Re-establish the canonical STYNX 1.x line at exact version 1.1.1 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.0.0

### Patch Changes

- bb469ee: Deduplicate the global `nestjs-cls` root module when multiple STYNX modules compose.

## 0.5.0

### Unified Version Rebaseline

- Align the STYNX root workspace and every public package on the shared 0.5.0 release line without changing runtime behavior or public contracts.

## 1.0.2

### Patch Changes

- cc0f53e: License and authorship metadata in manifests: SPDX `license: "BUSL-1.1"` and
  `author: "Antonio Augusto Russo <aarusso@nyxk.com.br>"` added to every
  publishable package.json. No runtime changes.

## 1.0.1

### Patch Changes

- 41a2a8b: Relicense: per-package LICENSE pointer files now reference the Business
  Source License 1.1 (see the repository LICENSE for parameters); package
  manifests and tarballs pick the new license text up from this release.

## 1.0.0

### Major Changes

- 8f6df55: Prepare the first `1.0.0` release line across every publishable STYNX and legacy compatibility package.
