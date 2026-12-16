# @stynx-nyx/migration-linter

## 3.2.0

### Minor Changes

- Consumer tooling fixes reported against 3.0.0.

  - `@stynx-nyx/cli`: `stynx api-docs write` and `stynx public-api-baselines write` publish the write pair of the generated contracts, from the same engines as `verify-api-coverage` and `verify-public-api-baselines` (#422). `.stynxrc.json` `apiCoverage.info` overrides the OpenAPI `info` block, and the legacy `docs/framework/api/openapi.json` mirror is refreshed only where it already exists.
  - `@stynx-nyx/cli`: `stynx list-routes` reports `@RequireRoles` and `@RequirePermissions` from `@stynx-nyx/backend` in `permissions` as `roles-<mode>(a,b)` / `permissions-<mode>(a,b)` (#425).
  - `@stynx-nyx/migration-linter`: quoted identifiers are read as the same tables and columns as their bare forms in every rule; `author_alias` is a personal-data column under `--lgpd`; the `LINT002` message names the `-- @no_soft_delete: <reason>` opt-out (#426).
  - `@stynx-nyx/migration-linter`: `LINT010` reads both groups of the dated `YYYYMMDD_NN_name.sql` prefix; every issue carries `path` relative to the working directory beside the root-relative `file`; usage and input errors exit 64 instead of the parser code 2 (#427).

## 3.1.0

### Patch Changes

- b8d6cfd: Require the patched Zod 4.6.6 runtime in packages that depend on Zod and refresh the fixed package group with the dependency security remediation. Update workspace dependency overrides within their existing majors for body-parser, fast-uri, multer, serialize-javascript, and undici.

## 3.0.0
