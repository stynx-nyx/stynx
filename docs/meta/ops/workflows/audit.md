# audit

Reference page for `.github/workflows/audit.yml`
("STYNX Weekly Audit").

Weekly remote run of the full product tiers that pull-request CI leaves to local runs.

## Triggers

Weekly cron (Monday 05:17 UTC) and manual dispatch.

## Jobs

- `audit-preflight`
- `audit-tier-gate` (needs preflight); runs `pnpm ci:stynx:remote-full` against a prepared PostgreSQL template
- `audit-integration` (needs preflight); `pnpm db:verify`, `pnpm check:rls-smoke` and `pnpm test:int`
- `audit-build` (needs preflight), matrix over operating systems

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

Not a pull-request gate. It is the remote check on the tiers that run locally through `pnpm ci:stynx` and `pnpm release:check`.
