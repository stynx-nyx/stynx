# ci

Reference page for `.github/workflows/ci.yml`
("STYNX CI").

Slim pull-request and branch CI.

## Triggers

Pull requests, and pushes to `main` and `release/**`.

## Jobs

- `install`
- `lint` (needs install)
- `typecheck` (needs lint)
- `lint:cycles` (needs lint)
- `migration-lint` (needs lint)
- `doctor` (needs typecheck); runs the STYNX doctor (`pnpm run doctor`, `scripts/stynx-doctor.mjs`), which must exit 0

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

`install`, `lint`, `typecheck` and `migration-lint` are required checks on `main`. Unit, integration, tier-gate and build run locally through `pnpm ci:stynx` / `pnpm release:check`, not in pull-request CI.
