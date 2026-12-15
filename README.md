# STYNX

STYNX is a `pnpm` and Turborepo monorepo for reusable NestJS and Angular
packages published under the `@stynx-nyx/*` scope.

STYNX is published. The `@stynx-nyx/*` packages are versioned together as one
fixed group and released to GitHub Packages; each release is tagged
`v<version>` and has a GitHub release. The current version is the `version`
field of any published package manifest, such as `packages/core/package.json`.
The published package roster is
`tools/repo-config/release/stynx-package-roster.json`, and
each package records its history in its own `CHANGELOG.md`.

## Workspace shape

| Tree                                  | Purpose                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------ |
| `packages/*`                          | Backend reusable libraries                                               |
| `packages-web/*`                      | Angular reusable libraries                                               |
| `reference/{api,web}/`                | Reference applications demonstrating framework usage                     |
| `domain/<module>/`                    | Product modules with API, web, database, and docs surfaces               |
| `tools/*`                             | Internal repository tooling                                              |
| `infra/cdk/`                          | AWS CDK infrastructure                                                   |
| `test/`                               | Central test harness                                                     |
| `database/{ddl,seed,migrations}/`     | Canonical SQL bootstrap, seed, and migration support                     |
| `docs/`                               | Architecture, contracts, operations, security, and product documentation |
| `tools/npm-security-upgrade-auditor/` | Repository-specific dependency security audit procedure                  |

The engineering rules and ownership boundaries for these paths are documented
in [docs/meta/development-contract.md](docs/meta/development-contract.md).

Decisions with lasting effect are recorded as ADRs in
[docs/adr/](docs/adr/README.md).

## Workspace commands

```bash
corepack pnpm install
corepack pnpm build
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm test:int
corepack pnpm test:e2e
corepack pnpm changeset
```

## Verification and release

Verification runs locally. Pull-request CI runs install, lint, typecheck,
cycle and migration lint, the STYNX doctor, the semantic PR title, Semgrep,
package policy, dependency audit and the docs build; it runs no unit or
integration test jobs.

- `pnpm ci:stynx` is the full local gate: engines, storage generators, API
  coverage and contract, SDK route smoke, RLS negatives, frontend smoke and
  accessibility, all lint families, typecheck, unit and integration tests,
  build and the STYNX doctor.
- `pnpm release:check` is the pre-release gate: `ci:stynx`, the database RLS
  check, the docs build and `ci:stynx:release` (coverage, security, provenance,
  release policy, public API baselines, consumer fixtures and release drafts).
- `pnpm ci:stynx:remote-full` adds end-to-end, performance and RLS smoke runs.
- `pnpm ci:reference-apps` verifies the reference consumers.
- `pnpm test:mutation` runs the Stryker campaign as optional, manually invoked
  hardening. Its result cannot promote or block a release.
- Releases use Changesets: add a changeset for the fixed group
  (`pnpm changeset`), run `pnpm version-packages`, run `pnpm release:check`,
  then publish through `pnpm release:publish:ci` or the `release` workflow.
  `pnpm release:status` and `pnpm release:drafts` report the pending release.

`.npmrc` maps the STYNX package scope to GitHub Packages. CI and release jobs
receive registry credentials through `NODE_AUTH_TOKEN`.
