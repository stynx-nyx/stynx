# `@stynx-nyx/cli` — STYNX workspace CLI for app scaffolding, migrations, doctor, audit, and adoption

`@stynx-nyx/cli` is the STYNX command-line tool for operations an app developer or workspace integrator runs day to day: scaffolding, migrations, health checks, audit-chain validation, privacy exports, and porting support.

## Purpose

Every STYNX-based app needs the same handful of operations: scaffold, migrate, doctor, audit-verify, ROPA-export, and (for the porting use case) adopt-scan. Embedding each as a bash script per app accumulates drift. `@stynx-nyx/cli` consolidates them with a consistent verb shape, JSON-output mode for CI, and the same input-validation discipline as the runtime packages. It's a thin orchestration layer — the heavy lifting lives in the runtime `@stynx-nyx/*` packages it shells into.

You reach for `@stynx-nyx/cli` when you're: bootstrapping a new STYNX app (`stynx init`), running a migration step in CI or locally, exporting a ROPA before an audit, verifying the audit chain hash, or driving the `adopt` flow when porting a foreign app's data + endpoints onto STYNX.

What it does NOT do: it does not run inside your app's runtime. It is a developer/operator tool, not a NestJS-injectable. For runtime equivalents (e.g. trigger a migration from app code), use `@stynx-nyx/data`'s migration helpers directly.

## Audience

Backend developers + workspace integrators. The `init` and `adopt` verbs are for the app-creation moment; the `migrate` / `doctor` / `audit` / `privacy` verbs are routine app-ops once the app is running.

## Install

```bash
pnpm add -D @stynx-nyx/cli
# or globally
pnpm add -g @stynx-nyx/cli
```

Then invoke as `stynx <verb>` (or via `pnpm exec stynx <verb>` if installed locally).

**Dependencies and version ranges:** see [Generated dependency reference](#generated-dependency-reference). **Node:** 24.x.

## Quick start

```bash
# Scaffold a new STYNX backend app
npx stynx init my-app

# Or scaffold with Angular workspace files
npx stynx init my-app --angular --dir /workspaces/

# Migrate up to head (platform migrations from the installed @stynx-nyx/data)
stynx migrate up --database-url postgres://localhost/my_app

# Or from an explicit directory
stynx migrate up --database-url postgres://localhost/my_app --migrations-dir ./db/platform

# Doctor: app-side health check
stynx doctor

# Verify audit chain integrity (idempotent)
stynx audit verify

# Generate LGPD ROPA
stynx privacy ropa --out ./ropa.json

# Generate a module from a validated blueprint into a new directory
stynx generate module --blueprint ./module-blueprint.json --out ./generated/example

# Later, verify the generated files are unchanged
stynx generate module --blueprint ./module-blueprint.json --out ./generated/example --check
```

## Public API surface

### CLI verbs

| Verb                               | Subcommand / Options                                                                              | Description                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init <app-name>`                  | `--angular --dir <dir>`                                                                           | Scaffold a new STYNX app. Produces a NestJS skeleton with `@stynx-nyx/*` packages pre-installed + a starter `AppModule`. `--angular` adds the Angular workspace under `packages-web/`. |
| `migrate status`                   | `[--database-url <url>] [--migrations-dir <path>]`                                                | Report applied, pending and rollbackable migrations.                                                                                                                                   |
| `migrate up`                       | `[--database-url <url>] [--dry] [--role-prefix <prefix>] [--migrations-dir <path>]`               | Apply pending platform migrations; `--dry` lists them without applying.                                                                                                                |
| `migrate down`                     | `[--database-url <url>] [--steps <n>] [--dry] [--role-prefix <prefix>] [--migrations-dir <path>]` | Roll back the last `<n>` applied migrations (default 1).                                                                                                                               |
| `migrate redo`                     | `[--database-url <url>] [--dry] [--role-prefix <prefix>] [--migrations-dir <path>]`               | Roll back the last migration and re-apply.                                                                                                                                             |
| `doctor`                           | `--repo-root <path>`                                                                              | Run the app-side health check for required paths, package linkage, and build health.                                                                                                   |
| `audit verify`                     | `--db <url>`                                                                                      | Verify the audit event chain's hash integrity end-to-end. Exits non-zero if a break is found.                                                                                          |
| `privacy ropa`                     | `--out <path>`                                                                                    | Generate a LGPD Record-of-Processing-Activities JSON document from the PII column registry.                                                                                            |
| `adopt scan`                       | `--source <dir> --out <path>`                                                                     | Scan a foreign app's controllers + DB schema; emit a structured adoption-plan.                                                                                                         |
| `adopt apply`                      | `--plan <path>`                                                                                   | Apply a previously-scanned adoption plan to the current STYNX repo.                                                                                                                    |
| `adopt apply-proposed-permissions` | `--plan <path>`                                                                                   | Apply the permission proposals from an adoption scan to `@stynx-nyx/auth` config.                                                                                                      |
| `adopt link-cognito-users`         | `--mapping <path>`                                                                                | Link foreign-app user identities to Cognito principals.                                                                                                                                |
| `generate module`                  | `--blueprint <file> --out <directory> [--check]`                                                  | Generate a Nest module and PostgreSQL migration from a validated blueprint; `--check` compares an existing output without writing.                                                     |

The blueprint uses `schemaVersion: "1.0.0"`, a `BP-*` ID, a PascalCase module name,
an application-owned SQL namespace, and entities with `id` and `tenant_id`
columns. Optional API resources select `list`, `get`, `create`, `update` or
`delete` operations. The generated controller uses one exact permission per
route, while repositories bind SQL parameters and the trusted request tenant.
The migration creates a new schema and FORCE RLS tables; apply it through your
database migration process before mounting the module. Register the generated
module behind the STYNX authentication guard and `StynxDataModule`, and grant
its generated permission keys in your application's policy. The generator
never applies SQL or grants permissions on its own. It refuses an existing
output directory; use `--check` to detect drift.

#### Generated contracts: checks and the write pair

The read-only checks (`list-routes`, `verify-stynx-boundary`, `verify-api-coverage`,
`verify-openapi-contract`, `verify-public-api-baselines`, `verify-rls-negative`) take `--json`
and exit 0 (PASS), 1 (FAIL) or 2 (could not run). The write pair produces the documents two of
them compare against, from the same engines:

| Verb                         | Writes                                                                                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api-docs write`             | The OpenAPI document at `.stynxrc.json` `apiCoverage.openapiPath` (default `docs/framework/contracts/openapi.json`) and any composition artifacts. `apiCoverage.info` overrides the document's `info` block. |
| `public-api-baselines write` | `publicApi.baselinePath` (default `docs/framework/contracts/public-api-baselines.json`) from the built declarations; build the packages first.                                                               |

Both take `--json` and report the files written; a package without built declarations exits 2
and leaves the baselines untouched. `list-routes` reports `@Permission` keys, the `Public`,
`System`, `ReadOnly` and `PublicTenantRoute` markers, and `@RequireRoles` / `@RequirePermissions`
from `@stynx-nyx/backend` as `roles-<mode>(a,b)` / `permissions-<mode>(a,b)`.

### Programmatic API

| Export                                                                                                     | Description                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `buildProgram`                                                                                             | Returns a `Commander.Command` with every verb registered. Useful in tests + workspace tooling. |
| `runDoctor`                                                                                                | Programmatic doctor entry point (also exported by `@stynx-nyx/testing`).                       |
| `migrateUp` / `migrateDown` / `migrateRedo` / `migrationStatus`                                            | Direct migration runners.                                                                      |
| `verifyAuditChain`                                                                                         | Direct audit-chain verifier.                                                                   |
| `generateRopaFromApp`                                                                                      | Direct ROPA generator.                                                                         |
| `scaffoldApp`                                                                                              | Direct scaffolder (init verb's implementation).                                                |
| `adoptScan` / `adoptApply` / `adoptApplyProposedPermissions` / `linkCognitoUsers` / `formatAdoptScanHuman` | Adoption flow entry points.                                                                    |

## Configuration

### Per-verb flags

Most verbs accept a `--repo-root` flag (defaulting to `process.cwd()`) and a `--db <url>` flag (defaulting to `process.env.DATABASE_URL`). Run `stynx <verb> --help` for the exhaustive list.

### Platform migration directory

`migrate status`, `up`, `down` and `redo` read the platform migrations from the first of:

1. `--migrations-dir <path>` (relative paths resolve against the current directory);
2. `packages/data/migrations/platform` under the current directory, when it exists (the STYNX monorepo layout);
3. `migrations/platform` of the `@stynx-nyx/data` package installed for the current directory (resolved like `require` from `<cwd>/package.json`, so a product repository only needs `@stynx-nyx/data` as a dependency).

When none exists the command fails and lists every location it tried. `--database-url` defaults to the `PG*` environment (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`).

### Environment variables

| Variable                 | Used by               | Description                                             |
| ------------------------ | --------------------- | ------------------------------------------------------- |
| `DATABASE_URL`           | migrate, audit verify | Default DB connection string.                           |
| `STYNX_AUDIT_CHAIN_HEAD` | audit verify          | Override the expected chain-head hash for verification. |

## Examples

### Example 1 — CI migration step

```yaml
# .github/workflows/migrate.yml
- name: Apply migrations
  run: pnpm exec stynx migrate up --database-url ${{ secrets.DATABASE_URL }}
```

### Example 2 — adoption scan + apply

```bash
# Scan a foreign repo
stynx adopt scan --source ../old-app --out ./adoption-plan.json

# Inspect (it's human-readable JSON)
cat adoption-plan.json | jq

# Apply
stynx adopt apply --plan ./adoption-plan.json
```

### Example 3 — programmatic use in workspace tooling

```ts
import { buildProgram } from '@stynx-nyx/cli';

const program = buildProgram();
await program.parseAsync(['node', 'stynx', 'migrate', 'status']);
```

## Common pitfalls

- **Running `stynx migrate up` against a production DB without dry-run** — there is no built-in dry-run gate. Wrap in `--db` to a staging URL first, OR use `stynx migrate status` to inspect what would run.
- **`stynx audit verify` exiting non-zero in CI** — the chain hash mismatched. Often caused by replaying audit events out-of-order in a test setup; not necessarily a true integrity break. Inspect the head hash before assuming compromise.

## Related packages

- [`@stynx-nyx/core`](/docs/packages/core/) — config loading + secret loader the CLI uses to read `DATABASE_URL` from secrets.
- [`@stynx-nyx/data`](/docs/packages/data/) — the migration runner the CLI delegates to.
- [`@stynx-nyx/audit`](/docs/packages/audit/) — the audit chain whose integrity `audit verify` checks.
- [`@stynx-nyx/privacy`](/docs/packages/privacy/) — the PII column registry the ROPA generator reads.
- [`@stynx-internal/create-stynx-app`](/docs/tools/create-stynx-app/) — a thinner npx-style scaffolder, alternative to `stynx init` for the very-first-time use case.

## TypeDoc reference

Full symbol-level API: [`/docs/api-reference/stynx-cli/`](/docs/api-reference/stynx-cli/)

<!-- stynx:generated-dependencies:start -->

## Generated dependency reference

This section is generated from `package.json`. Run `pnpm package-readmes:write` to update it.

### Runtime dependencies

- `@stynx-nyx/privacy`: `workspace:*`
- `commander`: `^15.0.0`
- `pg`: `^8.22.0`
- `typescript`: `~6.0.3`
- `yaml`: `^2.8.3`

### Optional dependencies

_None._

### Peer dependencies

_None._

### Development-only dependencies

- `@types/node`: `24.13.4`
- `@types/pg`: `^8.20.0`

<!-- stynx:generated-dependencies:end -->
