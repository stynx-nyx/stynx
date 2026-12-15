# STYNX agent guide

STYNX is a `pnpm` and Turborepo monorepo: the `@stynx-nyx/*` packages
(`packages/`, `packages-web/`, `tools/`), the reference applications
(`reference/api`, `reference/web`), product modules (`domain/`) and the
repository tooling (`scripts/`, `tools/repo-config`). There is no governance
framework: the checks are plain repository scripts listed in the root
`package.json`.

## Rules

- Use Conventional Commit subjects (`tools/repo-config/commitlint.config.cjs`).
- Preserve tests, assertions, coverage thresholds, mutation targets and quality
  gates. Never weaken or delete a test to make a change pass.
- Work within the requested scope and keep unrelated changes intact. Verify in
  proportion to risk.
- Deliver what was asked. Check in only when different readings of the request
  would lead to materially different work, or before an irreversible effect
  (publishing, pushing to `main`, deleting branches or data).

## Before you edit: routing table

| If you change…                                           | Read first                                                                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| any behavior or test change                              | `docs/meta/development-contract.md` Engineering rules (rule 6: preserve tests, assertions, coverage thresholds, mutation targets and quality gates) |
| tenancy, RLS, database, generated tooling, release state | the matching section of `docs/meta/development-contract.md` (authoritative for STYNX-specific boundaries)                                           |
| a published package's public API                         | the baseline step below                                                                                                                             |
| a workflow file                                          | its page in `docs/meta/ops/workflows/<stem>.md`; then `pnpm lint:workflows`                                                                         |
| a decision with lasting effect                           | `docs/adr/README.md`, then only the record you touch                                                                                                |
| a schema                                                 | `docs/framework/schemas/` for the schema you touch, and its readers (`git grep -l <file name>`)                                                     |

A failed check that names a contract section is also a read trigger.

## Recurring follow-ups

- Changing a published package's emitted declarations moves
  `docs/framework/contracts/public-api-baselines.json`. `pnpm api:baselines`
  (inside `pnpm test`) fails until you confirm the change is intended and run
  `pnpm api:baselines:write`.
- Adding, renaming or removing a workflow needs its reference page in
  `docs/meta/ops/workflows/`, paired one to one by stem.
- Dependency bumps to publishable packages need a changeset for the fixed
  group and `pnpm package-readmes:write`.
- Markdown path citations are checked by `node scripts/check-doc-paths.mjs`.

## Local verification

Unit, integration and build verification runs locally. Pull-request CI runs
only install, lint, typecheck, cycle and migration lint, the STYNX doctor, the
semantic PR title, Semgrep, package policy, dependency audit and the docs build.
Do not add unit or integration test jobs to pull-request CI.

- `pnpm ci:stynx` is the full local gate. Every step is also a script of its
  own; run the individual script when you only need one.
- `pnpm release:check` is the pre-release gate (`ci:stynx`, the database RLS
  check, the docs build and `ci:stynx:release`).

Report pre-existing failures separately from failures your change introduced.

## Release steps

1. Add a changeset for the fixed group (`pnpm changeset`).
2. Run `pnpm package-readmes:write` after dependency bumps.
3. Run `pnpm version-packages`.
4. Run `pnpm release:check`.
5. Before publishing, with a `read:packages` token, run
   `node scripts/verify-release-policy.mjs --registry-monotonicity --candidate-from-policy`.
   It is a pre-publication check: it requires the candidate version to be
   absent from the registry, so it fails once the release is out.
6. Publish through `pnpm release:publish:ci` or the `release` workflow, only
   when the Owner asks for it. Push the per-package tags and `v<version>`.
7. Verify after publishing with
   `npm view @stynx-nyx/<package> dist-tags --registry=https://npm.pkg.github.com`
   (`latest` is the new version); the publication receipts in
   `.artifacts/publication/` record each package's integrity.

## Decisions

Architecture, contract, security, data-model and operational choices with
lasting effect get an ADR in `docs/adr/` and a line in its index. Routine
implementation choices do not.
