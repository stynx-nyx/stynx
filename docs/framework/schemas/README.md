# Schemas

This directory holds the STYNX product schemas. The HTTP error-envelope schema is
consumed by runtime and documentation tooling; generated documentation is a
published view, never a second source.

`error-envelope.schema.json` (described in `error-envelope.md`) defines the stable
shape of error responses produced by `@stynx-nyx/core`'s `StynxErrorFilter`.

`outbox-retirement.schema.json` defines the minor-release retirement input and
JSON receipt. Service `Date` values serialize as ISO instants; runtime/SQL also
enforce the documented UTF-8 byte bounds. Retirement never proves delivery.

`offline-import.schema.json` defines the closed versioned storage DTO union
(eleven kinds under `/1`, additively twelve under `/2`),
exact primary-key mappings and archived-response envelope for owner-only import.
The import contract additionally requires byte bounds, legal-JSON/canonical
digest validation, lossless timestamp/bigint handling and cross-record invariants;
schema validity alone is not an import or archive-verification pass.
`scripts/offline-import-schema-generate.mjs` generates
`packages/offline-sync/src/import-schema.generated.ts` from it.

Raw offline import text enters through exported `parseOfflineImportManifest`,
which detects duplicate decoded object names before closed validation. A schema
validator applied to an already parsed object cannot recover discarded keys;
object import still validates independently and performs the live checks.

`http-api-compositions.schema.json` defines the closed declaration-alternative and
published operation-ID compatibility registry in
`docs/framework/contracts/http-api-compositions.json`, read by the
`@stynx-nyx/cli` API-coverage engine. Exact source/controller/method/path
membership, immutable 1.5.7 provenance, uniqueness, complete variant coverage and
source/mounted/OpenAPI agreement are additional semantic obligations. This
registry is not evidence that a runtime composition was mounted or measured.
