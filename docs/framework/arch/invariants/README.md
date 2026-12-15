# Invariants

This directory contains the active machine-readable STYNX invariants. Each JSON
file is one invariant instance: it names the rule, its scope and the deterministic
verification that enforces it.

## Active Areas

- RBAC and tenant access: `INV-RBAC-001.json`, `INV-TENANCY-001.json`.
- Privacy and LGPD handling: `INV-PRIVACY-001.json`.
- Package topology and layering: `INV-CORE-001.json` (umbrella claim over the full framework surface; renamed from `INV-PACKAGES-001` post-Phase-I to satisfy the id↔domain check).
- CLI and generators: `INV-CLI-001.json` through `INV-CLI-004.json`.
- Flow design/runtime behavior: `INV-FLOW-001.json`, `INV-FLOW-002.json`,
  `INV-FLOW-003.json`.
- Offline sync: `INV-OFFLINE-001.json`.
- Coverage, errors, and performance: `INV-COVERAGE-001.json`,
  `INV-ERROR-001.json`, `INV-PERF-001.json`.

`RBAC-001-allowlist.json` is the narrow bootstrap/development exception list
referenced by `INV-RBAC-001`; it is policy data, not an additional invariant.

Tests and docs should reference invariant IDs rather than duplicating their full
JSON bodies.
