# module-demo-bookmark

Reference page for `.github/workflows/module-demo-bookmark.yml`
("module-demo-bookmark").

Build and security checks for the demo bookmark domain module.

## Triggers

Manual dispatch, and pushes and pull requests that touch the module paths.

## Jobs

- `build`
- `security`
- `workspace-typecheck` (calls the reusable typecheck workflow)

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

Path-filtered and not a required check.
