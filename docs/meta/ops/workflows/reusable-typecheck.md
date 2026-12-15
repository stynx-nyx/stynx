# reusable-typecheck

Reference page for `.github/workflows/reusable-typecheck.yml`
("reusable-typecheck").

Reusable workspace typecheck called by other workflows.

## Triggers

`workflow_call` only.

## Jobs

- `typecheck` for the requested Node version

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

Called by `module-demo-bookmark.yml`.
Typecheck runs on the same ref supersede older runs of this read-only reusable
workflow. Its concurrency group uses a distinct prefix from the caller's group.
