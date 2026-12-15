# release

Reference page for `.github/workflows/release.yml`
("STYNX Release").

Publishes the release via Changesets after exact-main checks.

## Triggers

Pushes to `main` and manual dispatch.

## Jobs

- `release`: verifies the exact-main publication authorization, builds, validates registry monotonicity when publishing, then runs the Changesets action (`pnpm version-packages`, `pnpm release:publish:ci`) and uploads the publication plan and receipts

## Credentials

The workflow `GITHUB_TOKEN`; secrets `NPM_TOKEN`, `PACKAGES_READ_TOKEN`; variable `STYNX_ENABLE_REGISTRY_PUBLISH`.

## Notes

A `main` push only prepares or updates the Changesets release PR. Publication needs a `workflow_dispatch` with `publish: true`, a `candidate_sha` equal to the current `main` head, and `STYNX_ENABLE_REGISTRY_PUBLISH=true`.
