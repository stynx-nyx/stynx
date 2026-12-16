# @stynx-nyx/outbox

## 3.2.0

### Patch Changes

- @stynx-nyx/contracts@3.2.0
- @stynx-nyx/core@3.2.0
- @stynx-nyx/data@3.2.0

## 3.1.0

### Patch Changes

- b8d6cfd: Require the patched Zod 4.6.6 runtime in packages that depend on Zod and refresh the fixed package group with the dependency security remediation. Update workspace dependency overrides within their existing majors for body-parser, fast-uri, multer, serialize-javascript, and undici.
- Updated dependencies [b8d6cfd]
- Updated dependencies [aa3ea03]
  - @stynx-nyx/contracts@3.1.0
  - @stynx-nyx/core@3.1.0
  - @stynx-nyx/data@3.1.0

## 3.0.0

### Patch Changes

- Updated dependencies [4a35f0b]
  - @stynx-nyx/core@3.0.0
  - @stynx-nyx/data@3.0.0
  - @stynx-nyx/contracts@3.0.0

## 1.6.2

### Patch Changes

- Updated dependencies [ea81001]
  - @stynx-nyx/contracts@1.6.2
  - @stynx-nyx/core@1.6.2
  - @stynx-nyx/data@1.6.2

## 1.6.1

### Patch Changes

- @stynx-nyx/contracts@1.6.1
- @stynx-nyx/core@1.6.1
- @stynx-nyx/data@1.6.1

## 1.6.0

### Minor Changes

- d3a9e9d: Add tenant-scoped terminal delivery retirement with immutable actor-attributed
  receipts and independently verifiable consumer storage bindings. RETIRED is an
  additive terminal status; exhaustive delivery-state consumers must handle it.

### Patch Changes

- Updated dependencies [d3a9e9d]
  - @stynx-nyx/data@1.6.0
  - @stynx-nyx/contracts@1.6.0
  - @stynx-nyx/core@1.6.0

## 1.5.7

### Patch Changes

- 64e3d08: Make the application SQL role configuration (UPS-OBX-10, #320; ADR-OUTBOX-0003 D1).
  `StynxDataModuleOptions.appRoleName` (default `'stynx_app'`, a PostgreSQL identifier of at most
  63 bytes, validated at module construction) is the role `requireActor` transactions, outbox
  appends and outbox stream reads expect as `current_user`; `Database.appRoleName` exposes the
  resolved name read-only and no request-path literal remains. `TransactionIdentityMismatchError`
  gains a typed `mismatch` and `OutboxEventTransactionError` a typed `reason` (also in `context`)
  that separate the wrong SQL role from isolation, read-only, recovery, tenant and actor refusals;
  every existing code, status and message is kept. Platform migration
  `0025_outbox_attempt_guard_role_independent.sql` replaces the body of
  `outbox.guard_app_attempt_completion()` so the 0022 immutability checks apply to every role
  except the owner of `outbox.event_attempts` (SQLSTATE `42501` kept, no role named). New
  fail-closed startup behaviour for every installation: before the application pool serves its
  first app-role transaction the data module verifies on an application connection that
  `current_user` is the configured role, that it is neither a superuser nor `BYPASSRLS`, and that
  a differing `session_user` behind `SET ROLE` satisfies both attribute checks; the outbox module
  verifies at bootstrap that the role neither owns nor is a member of the owner of any outbox
  relation. A failure raises `AppRoleConfigurationError` (`APP_ROLE_CONFIGURATION`, naming the
  property) or `OutboxAppRoleOwnershipError` (`OUTBOX_APP_ROLE_OWNERSHIP`) and prevents startup;
  an application pool that is unreachable at bootstrap is checked on its first acquisition.
- Updated dependencies [64e3d08]
  - @stynx-nyx/data@1.5.7
  - @stynx-nyx/contracts@1.5.7
  - @stynx-nyx/core@1.5.7

## 1.5.6

### Patch Changes

- 6589489: Route named destinations over the entity selector (UPS-OBX-11, #320; ADR-OUTBOX-0003 D4).
  `OutboxModuleOptions.destinations` registers `OutboxDestination` entries — a name, an
  `OutboxEntitySelector` and an optional `OutboxDispatcherPort`. A name is accepted by
  `dispatchEventsDue`, `dispatchTenantEventsDue` (filter `{ destination }`, exported as
  `OutboxDispatchFilter`) and `getQueueHealth` (`destination`) in place of its selector, and the
  events it matches are sent through its own port or, without one, the module `dispatcher`
  (`STYNX_OUTBOX_DESTINATIONS` provider, new injection token). The registry is validated when
  `OutboxService` is constructed: unique names, no entity matched by two destinations, and every
  destination covered by `dispatchableEntities` when that is set; an unknown name is a `RangeError`
  before any transaction. No table, column, status or stored destination is added, the
  per-aggregate order is unchanged, and without a registry the behaviour of 1.5.5 is unchanged.
  - @stynx-nyx/contracts@1.5.6
  - @stynx-nyx/core@1.5.6
  - @stynx-nyx/data@1.5.6

## 1.5.5

### Patch Changes

- @stynx-nyx/contracts@1.5.5
- @stynx-nyx/core@1.5.5
- @stynx-nyx/data@1.5.5

## 1.5.4

### Patch Changes

- 37e15ff: Add event-mode destinations to the outbox (UPS-OBX-07).
  `OutboxModuleOptions.dispatchableEntities` takes an `OutboxEntitySelector`
  (`entities` for exact names, `entityPrefixes` for literal prefixes). When it is
  set, `appendInTransaction` and `appendManyInTransaction` create a delivery row
  only for an event whose `entity` matches; any other event is written to the log
  alone, so it is never claimed, never sent, has no attempt row, is not counted by
  `getQueueHealth` and never blocks a later event of its aggregate. Event ids,
  `created_at`, idempotency and `OutboxEventStreamSource` are unchanged.
  `dispatchEventsDue` and `dispatchTenantEventsDue` accept an optional entity
  filter as a second argument, so each destination can be drained by its own
  sweep. Without the option and without a filter the behavior is that of 1.5.3;
  no migration is required.
  - @stynx-nyx/contracts@1.5.4
  - @stynx-nyx/core@1.5.4
  - @stynx-nyx/data@1.5.4

## 1.5.3

### Patch Changes

- fef9470: Add tenant-scoped event-mode read ports and an operator retry to
  `OutboxService`, all running as `stynx_app` with an actor-bearing request
  context and FORCE RLS (never owner): `listEvents()` (delivery status and
  `entity` equality/prefix filters, `createdAt desc, id desc` keyset pages),
  `getEventDelivery()`, `getAggregateDelivery()`, `listEventAttempts()` (raw
  bytes only with `includeBytes`) and `getQueueHealth()`. `retryEvent()` makes
  an `ERROR` delivery `PENDING` and eligible now or at the earlier of its
  current eligibility and the backoff time,
  preserving attempts, `last_error` and the attempt/ACK ledgers; any other state
  raises the new `OutboxEventNotFailedError`, and a missing or foreign event
  raises `OutboxNotFoundError`. Existing methods are unchanged.
- Updated dependencies [59d04a7]
- Updated dependencies [47426a6]
- Updated dependencies [d98960b]
  - @stynx-nyx/data@1.5.3
  - @stynx-nyx/contracts@1.5.3
  - @stynx-nyx/core@1.5.3

## 1.5.2

### Patch Changes

- @stynx-nyx/contracts@1.5.2
- @stynx-nyx/core@1.5.2
- @stynx-nyx/data@1.5.2

## 1.5.1

### Patch Changes

- 8e09a90: Expose a per-statement deadline for transactional commands, add tenant-scoped
  outbox dispatch and ACK under application RLS, and improve signature trust
  classification for authentic unsupported PDF cross references and OCSP errors.
- Updated dependencies [8e09a90]
  - @stynx-nyx/data@1.5.1
  - @stynx-nyx/contracts@1.5.1
  - @stynx-nyx/core@1.5.1

## 1.5.0

### Minor Changes

- 5dffc83: Complete the CTG9 signature trust verification, ordered transactional event log
  and delivery receipts, and durable offline batch, numbering and conflict
  protocols for STYNX 1.5.0. Apply the additive platform and offline-sync
  migrations before enabling the new modes. Existing E6 offline behavior remains
  available when no CTG9 policy resolver is configured. The fixed STYNX package
  group advances together.

### Patch Changes

- Updated dependencies [c6ddb66]
- Updated dependencies [42bbb43]
- Updated dependencies [2a94cac]
- Updated dependencies [7eec2d7]
- Updated dependencies [8a800c2]
  - @stynx-nyx/contracts@1.5.0
  - @stynx-nyx/data@1.5.0
  - @stynx-nyx/core@1.5.0

## 1.5.0-rc.3

### Patch Changes

- Updated dependencies [c6ddb66]
  - @stynx-nyx/contracts@1.5.0-rc.3
  - @stynx-nyx/core@1.5.0-rc.3
  - @stynx-nyx/data@1.5.0-rc.3

## 1.5.0-rc.2

### Patch Changes

- @stynx-nyx/contracts@1.5.0-rc.2
- @stynx-nyx/core@1.5.0-rc.2
- @stynx-nyx/data@1.5.0-rc.2

## 1.5.0-rc.1

### Patch Changes

- Updated dependencies [2a94cac]
  - @stynx-nyx/core@1.5.0-rc.1
  - @stynx-nyx/contracts@1.5.0-rc.1
  - @stynx-nyx/data@1.5.0-rc.1

## 1.4.0

### Minor Changes

- 1565d4e: Adopt DEVAI 1.5.0 and its release profile 1.4.0, keeping mutation testing as
  optional manual hardening outside all CI, acceptance, and publication gates.

### Patch Changes

- Updated dependencies [1565d4e]
  - @stynx-nyx/contracts@1.4.0
  - @stynx-nyx/core@1.4.0
  - @stynx-nyx/data@1.4.0

## 1.3.1

### Patch Changes

- 773ad90: Release tooling: the 1.3.0 CHANGELOG sections list sibling packages as `@2.0.0` under "Updated dependencies"; Changesets' peer-dependency inference had computed 2.0.0 before the version was corrected to 1.3.0 by hand. The references now read `@1.3.0`. The workspace `version-packages` script applies the fixed-group version rule from now on (the highest bump a changeset declares for a group member; a peer-inferred major is corrected in manifests and changelogs). No public API or runtime behaviour changes.
- Updated dependencies [773ad90]
  - @stynx-nyx/contracts@1.3.1
  - @stynx-nyx/core@1.3.1
  - @stynx-nyx/data@1.3.1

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
  - @stynx-nyx/core@1.3.0
  - @stynx-nyx/data@1.3.0

## 1.2.0

### Unified Version Rebaseline

- Advance the canonical STYNX 1.x line to exact version 1.2.0 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.1.1

### Unified Version Rebaseline

- Re-establish the canonical STYNX 1.x line at exact version 1.1.1 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.0.0

### Minor Changes

- c793a9d: Add the transactional outbox promoted from PEC: same-transaction enqueue,
  concurrent safe claiming, pluggable HTTP dispatch, configurable retry backoff,
  and HMAC-verified inbound ACK helpers.

### Patch Changes

- Updated dependencies [bb469ee]
- Updated dependencies [0aa9695]
- Updated dependencies [e99b2cc]
  - @stynx-nyx/core@1.0.0
  - @stynx-nyx/data@1.0.0
  - @stynx-nyx/contracts@1.0.0

## 0.5.0

### Minor Changes

- Initial release. Promoted from pec's `integration.renach_outbox` transactional
  outbox (`transmissions.service.ts`) into a generalized, entity-agnostic
  package: same-transaction `enqueue(trx, envelope)`, claim-and-dispatch via
  `FOR UPDATE SKIP LOCKED`, a pluggable `OutboxDispatcherPort` (HTTP shipped;
  EventBridge port reserved for a later package), a configurable
  `OutboxBackoffPolicy` (pec hardcoded `now() + 15 minutes`), and an
  HMAC-SHA256 inbound ACK signature helper promoted from pec's
  `webhook-signature.ts`. See `law/adr/ADR-OUTBOX-0001-transactional-outbox-promotion.md`.
