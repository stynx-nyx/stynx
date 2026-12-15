---
'@stynx-nyx/cli': patch
---

`verify-api-coverage` reads the HTTP API composition registry from `docs/framework/contracts/http-api-compositions.json` (schema `docs/framework/schemas/http-api-compositions.schema.json`) by default. Set `stynx.apiCoverage.compositionsPath` (and optionally `compositionsSchemaPath`) in `package.json` or `.stynxrc.json` to use another location. Repositories that keep the registry at the former `law/policy/http-api-compositions.json` (schema `law/schemas/http-api-compositions.schema.json`) are still read from there when the default file is absent. A missing registry is now refused only when a registry path is configured or a composition schema is present; the `law/constitution.md` sentinel is no longer consulted. The patch bump folds into the fixed group's 3.1.0 minor.
