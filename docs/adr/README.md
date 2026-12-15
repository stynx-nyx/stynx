# Architecture Decision Records

Architecture Decision Records capture durable STYNX product and engineering
decisions: package boundaries, contracts, storage, security exceptions, test and
CI policy, and the release line. New decisions with lasting effect get a record
here (`docs/adr/<yyyy-mm-dd>-<slug>.md` or `ADR-<AREA>-<NNNN>-<slug>.md`) and a
line in this index.

Historical DEVAI adoption, local-RC and release-campaign records were removed on
2026-12-15 together with the DEVAI framework
([ADR-PROGRAM-0001](2026-12-15-stynx-3x-consumer-program.md) D7); see git history
before `b6283c6ebfbc`.

## Accepted Decisions

- [ADR-PROGRAM-0001 — STYNX 3.x consumer program for DETRAN and TEAT (Owner decisions D1–D7)](2026-12-15-stynx-3x-consumer-program.md) — Owner accepted 2026-12-15.
- [ADR-DEVAI-ADOPTION-0027 — app.* GUC dialect and deny-by-default boundaries for STYNX itself (S10 SM-05, SM-12)](2026-10-23-s10-app-guc-dialect-and-workspace-boundaries.md)
- [ADR-RELEASE-0006 — STYNX 3.0.0 SM-21 fixed-group release and exact publication scope](2026-10-22-stynx-3.0.0-sm-21-release.md)
- [ADR-MOBILE-OFFLINE-0005 — Additive acceptance evidence](ADR-MOBILE-OFFLINE-0005-acceptance-evidence.md)
- [Bind explicit client roots and isolate demo bookmark storage](2026-10-11-client-roots-and-demo-bookmark-storage.md)
- [ADR-SECURITY-FORK-0001 — Maintained braces and HTTP cache security forks](2026-10-10-maintained-braces-security-fork.md)
- [ADR-OUTBOX-0004 — Terminal delivery retirement and closed consumer storage bindings](ADR-OUTBOX-0004-retirement-and-closed-storage.md) — supersedes only OUTBOX-0003 D5 and specifies D2/D3 deliverables.
- [ADR-MOBILE-OFFLINE-0004 — Durable parity and verified import](ADR-MOBILE-OFFLINE-0004-minor-parity-and-import.md) — resolves the accepted minor-release scope while preserving E6 and historical evidence.
- [Keep reference-stack compose builds off bake entitlements](2026-10-08-compose-bake-entitlements.md)
- [Time-boxed workspace audit exception for unpatched dev and docs advisories](2026-10-04-workspace-audit-exception.md)
- [main requires no approving review and no code-owner review](2026-09-27-main-review-policy.md)
- [Mobile/offline E6 promotion from TEAT](ADR-MOBILE-OFFLINE-0001-teat-promotion.md)
- [ADR-MOBILE-OFFLINE-0002 — Durable offline batch and numbering parity](ADR-MOBILE-OFFLINE-0002-sync-parity.md) — additive CTG9 decision.
- [ADR-MOBILE-OFFLINE-0003 — Pending queue state, open manual review, typed receipt context and consumer-owned offline storage](ADR-MOBILE-OFFLINE-0003-queue-states-and-consumer-storage.md) — amends ADR-MOBILE-OFFLINE-0002 decisions 2, 4 and 5.
- [Canonical 1.x package line and registry anomaly correction](ADR-VERSION-LINE-0001.md)
- [CI economy, release authority, and database isolation](2026-08-24-ci-economy.md)
- [ADR-WORKLIST-0001 — Flow and worklist boundary, distribution, and SLA clocks](ADR-WORKLIST-0001-flow-boundary-distribution-sla.md)
- [ADR-JOBS-0001 — Postgres-backed scheduler and worker runtime for `@stynx-nyx/jobs`](ADR-JOBS-0001-postgres-scheduler-worker.md)
- [ADR-JOBS-0002 — Tenant actor execution and local scheduling for jobs 1.5](ADR-JOBS-0002-actor-tenant-local-clock.md) — supersedes ADR-JOBS-0001 handler context and UTC cron decisions.
- [ADR-OUTBOX-0001 — Transactional outbox promoted from pec (E3)](ADR-OUTBOX-0001-transactional-outbox-promotion.md)
- [ADR-OUTBOX-0002 — Append-only event log and per-event delivery](ADR-OUTBOX-0002-event-log-and-delivery.md) — additive CTG9 decision.
- [ADR-OUTBOX-0003 — Configurable application role, consumer-owned outbox storage and named destinations](ADR-OUTBOX-0003-configurable-role-and-consumer-storage.md) — amends ADR-OUTBOX-0002 role-name and platform-only storage decisions.
- [ADR-SIGNATURE-0001 — Verified trust evidence for regulated signatures](ADR-SIGNATURE-0001-trust-evidence.md) — opt-in CTG9 trust gate.
- [ADR-SIGNATURE-0002 — Minimal PAdES-B-LTA verification and trust-profile sets](ADR-SIGNATURE-0002-minimal-lta-and-profile-sets.md) — amends ADR-SIGNATURE-0001 decisions 2, 3 and 4; independent security review required before release.
- [ADR-SESSIONS-0001 — Provider-neutral session inventory and control](ADR-SESSIONS-0001-provider-neutral-session-control.md)
- [ADR-SESSIONS-0002 — Monthly partition maintenance for auth.sessions](ADR-SESSIONS-0002-monthly-partition-maintenance.md)
- [ADR-SESSIONS-0003 — Retain auth.sessions month partitions for 90 days after the month ends](ADR-SESSIONS-0003-partition-retention.md)
- [ADR-PREFERENCES-0001 — Tenant-subject preferences boundary](ADR-PREFERENCES-0001-tenant-subject-preferences.md)
- [ADR-001 — Soft Delete](ADR-001-soft-delete.md)
- [ADR-002 — Permissions Caching](ADR-002-perms-caching.md)
- [ADR-003 — RBAC Matrix Role in a Framework Repository](ADR-003-rbac-matrix-role.md)
- [ADR-FE-CONTRACTS-0001 — Frontend Completeness Contract Pins](ADR-FE-CONTRACTS-0001-frontend-completeness-contract-pins.md)
- [ADR-FE-PACKAGING-0001 — Angular Package Format for packages-web](ADR-FE-PACKAGING-0001-ng-packagr-adoption.md)
- [ADR-FE-ICU-i18n-0002 — Package Catalogs and ICU MessageFormat for packages-web](ADR-FE-ICU-i18n-0002-package-catalogs-and-icu.md)
- [ADR-FE-FLOW-PUBLISH-0003 — Flow Draft and Publish Contract](ADR-FE-FLOW-PUBLISH-0003-draft-publish-contract.md)
- [ADR-FE-AUDIT-CONTRACT-0004 — Frontend Audit Read Contract](ADR-FE-AUDIT-CONTRACT-0004-audit-read-contract.md)
- [ADR-PDF-A-BOUNDARY — PDF/A Boundary](ADR-PDF-A-BOUNDARY.md)
- [ADR-PDF-A-CONFORMANCE — PDF/A-2b Conformance for STYNX PDF Output](ADR-PDF-A-CONFORMANCE.md)
- [ADR-PDF-A-VALIDATOR-CONTRACT — PDF/A Validator Contract](ADR-PDF-A-VALIDATOR-CONTRACT.md)
- [ADR-XMLDSIG-CONTRACT — XMLDSig Contract for `@stynx-nyx/signature`](ADR-XMLDSIG-CONTRACT.md)
- [ADR-HARDENING-0001 — k6 baseline comparison on p95 and p99 with reference floors](2026-09-12-k6-baseline-comparison.md)
- [ADR-RELEASE-0002 — Storage version materialization](2026-10-12-storage-version-materialization.md)
- [Exact postrelease PKI fixture scan boundary](2026-09-29-postrelease-pki-fixture-scan.md)
- [ADR-NOTIFICATIONS-0001 — Notification delivery capability](ADR-NOTIFICATIONS-0001-delivery-capability.md)
- [ADR-TEST-TAXONOMY-2026-06-11 — STYNX test taxonomy and e2e naming contract](2026-06-11-test-taxonomy.md)
- [Tiered mutation thresholds, controller exclusion, CI/PR split mode](2026-05-21-mutation-thresholds-tiered.md)
- [Test gate tiers](2026-05-19-test-gate-tiers.md)

## Related RFCs

Some older decisions still live under [the preserved RFC corpus](../meta/rfcs/).
Treat ADRs as the place for new architecture decisions.
