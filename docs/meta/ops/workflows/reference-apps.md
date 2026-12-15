# reference-apps

Reference page for `.github/workflows/reference-apps.yml`
("STYNX Reference Apps").

Builds the reference API and runs the reference web end-to-end suite and container security scan.

## Triggers

Manual dispatch, and pull requests and pushes to `main` that touch the reference app paths.

## Jobs

- `reference-api`
- `reference-web-e2e` (needs reference-api); Playwright end-to-end tests
- `container-security`

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

Path-filtered and not a required check.
