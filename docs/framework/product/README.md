# Product

STYNX is a framework repository, so this directory does not hold a single
tenant application's business backlog. It holds the product examples that
describe reference journeys, adoption scenarios and framework capabilities that
consumers can reuse.

## Contents

- [use-cases/](use-cases/README.md): the two reference-application use-case
  catalogs (`stynx-reference-app.json`, `stynx-reference-app-extended.json`),
  used by the coverage and RBAC diagnostics.
- [blueprints/](blueprints/README.md): draft module blueprints and scaffold
  inputs, including the demo bookmark blueprint. Drafts are not runtime package
  contracts.

The published documentation site mirrors these files.

Business rules for a consuming application belong in that application's own
repository, not in STYNX.
