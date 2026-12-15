---
'@stynx-nyx/auth': minor
'@stynx-nyx/idempotency': minor
'@stynx-nyx/core': minor
'@stynx-nyx/health': minor
'@stynx-nyx/backend': patch
'@stynx-nyx/i18n': patch
'@stynx-nyx/angular-i18n': patch
'@stynx-nyx/cli': minor
---

3.1.0: consumer defect fixes for the DETRAN and TEAT adopters, and the minor that carries S10 SM-05/SM-12 (see `s10-sm05-sm12-app-guc-boundaries.md`).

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
