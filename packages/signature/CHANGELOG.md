# @stynx-nyx/signature

## 3.2.0

### Patch Changes

- @stynx-nyx/health@3.2.0
- @stynx-nyx/integration-adapter@3.2.0

## 3.1.0

### Patch Changes

- b8d6cfd: Require the patched Zod 4.6.6 runtime in packages that depend on Zod and refresh the fixed package group with the dependency security remediation. Update workspace dependency overrides within their existing majors for body-parser, fast-uri, multer, serialize-javascript, and undici.
- Updated dependencies [b8d6cfd]
- Updated dependencies [aa3ea03]
  - @stynx-nyx/health@3.1.0
  - @stynx-nyx/integration-adapter@3.1.0

## 3.0.0

### Patch Changes

- @stynx-nyx/health@3.0.0
- @stynx-nyx/integration-adapter@3.0.0

## 1.6.2

### Patch Changes

- @stynx-nyx/health@1.6.2
- @stynx-nyx/integration-adapter@1.6.2

## 1.6.1

### Patch Changes

- @stynx-nyx/health@1.6.1
- @stynx-nyx/integration-adapter@1.6.1

## 1.6.0

### Minor Changes

- 845c5b7: Verify the minimal single-DSS, single-document-timestamp PAdES-B-LTA shape with explicit archive TSA trust, archive-time historical evidence and profile-bound readiness challenges.

### Patch Changes

- @stynx-nyx/health@1.6.0
- @stynx-nyx/integration-adapter@1.6.0

## 1.5.7

### Patch Changes

- @stynx-nyx/health@1.5.7
- @stynx-nyx/integration-adapter@1.5.7

## 1.5.6

### Patch Changes

- 719be6c: UPS-SIG-07 (ADR-SIGNATURE-0002 D2): declare several trust profiles in one mounted module. `StynxSignatureModuleOptions` gains `trustProfiles` (the declared set is `trustProfile` plus the list; a repeated `id` is a configuration error at `forRoot`) and `trustProfileAggregation` (`all`, the default, or `any`). The boot guard evaluates every declared profile. Once `trustProfiles` is configured, a regulated `sign`, `verify` or `checkReadiness` naming a production profile outside the set fails closed with the new `SignatureProfileNotDeclaredError`, and the declared entry governs the call. `SignatureReadinessIndicator` accepts a profile list and reports each profile's `id`, `revision`, status, capabilities and verifier kind in `details.profiles`; `SignatureHealthIntegration.forRoot` wires it. `declaredTrustProfiles` is exported. With only `trustProfile`, boot and health output are those of 1.5.3.
  - @stynx-nyx/health@1.5.6
  - @stynx-nyx/integration-adapter@1.5.6

## 1.5.5

### Patch Changes

- @stynx-nyx/health@1.5.5
- @stynx-nyx/integration-adapter@1.5.5

## 1.5.4

### Patch Changes

- @stynx-nyx/health@1.5.4
- @stynx-nyx/integration-adapter@1.5.4

## 1.5.3

### Patch Changes

- b32878c: Add an optional declarative QUALIFIED rule to `createCmsTrustVerifier`: `SignatureTrustProfile.qualifiedPolicies` (with a verifier-level `qualifiedPolicies` fallback) lists consumer-supplied certificate policy OIDs that confer QUALIFIED on a verified signer certificate. The proof records the attaining rule in the new optional `qualifiedBy` field (`certificate-policy` or `consumer-predicate`). Without the rule, verification is unchanged from 1.5.0.
  - @stynx-nyx/health@1.5.3
  - @stynx-nyx/integration-adapter@1.5.3

## 1.5.2

### Patch Changes

- @stynx-nyx/health@1.5.2
- @stynx-nyx/integration-adapter@1.5.2

## 1.5.1

### Patch Changes

- 8e09a90: Expose a per-statement deadline for transactional commands, add tenant-scoped
  outbox dispatch and ACK under application RLS, and improve signature trust
  classification for authentic unsupported PDF cross references and OCSP errors.
  - @stynx-nyx/health@1.5.1
  - @stynx-nyx/integration-adapter@1.5.1

## 1.5.0

### Minor Changes

- 5dffc83: Complete the CTG9 signature trust verification, ordered transactional event log
  and delivery receipts, and durable offline batch, numbering and conflict
  protocols for STYNX 1.5.0. Apply the additive platform and offline-sync
  migrations before enabling the new modes. Existing E6 offline behavior remains
  available when no CTG9 policy resolver is configured. The fixed STYNX package
  group advances together.
- c67774f: Add runtime CMS, ASN.1, X.509 and STYNX health dependencies for the CTG9
  signature trust verifier and production readiness integration. This dependency
  change prepares the API implementation and does not itself provide regulated
  signature verification. The fixed STYNX package group advances together.

### Patch Changes

- Updated dependencies [8a800c2]
  - @stynx-nyx/integration-adapter@1.5.0
  - @stynx-nyx/health@1.5.0

## 1.5.0-rc.3

### Patch Changes

- @stynx-nyx/integration-adapter@1.5.0-rc.3

## 1.5.0-rc.2

### Patch Changes

- @stynx-nyx/integration-adapter@1.5.0-rc.2

## 1.5.0-rc.1

### Patch Changes

- @stynx-nyx/integration-adapter@1.5.0-rc.1

## 1.4.0

### Minor Changes

- 1565d4e: Adopt DEVAI 1.5.0 and its release profile 1.4.0, keeping mutation testing as
  optional manual hardening outside all CI, acceptance, and publication gates.

### Patch Changes

- Updated dependencies [1565d4e]
  - @stynx-nyx/integration-adapter@1.4.0

## 1.3.1

### Patch Changes

- 773ad90: Release tooling: the 1.3.0 CHANGELOG sections list sibling packages as `@2.0.0` under "Updated dependencies"; Changesets' peer-dependency inference had computed 2.0.0 before the version was corrected to 1.3.0 by hand. The references now read `@1.3.0`. The workspace `version-packages` script applies the fixed-group version rule from now on (the highest bump a changeset declares for a group member; a peer-inferred major is corrected in manifests and changelogs). No public API or runtime behaviour changes.
- Updated dependencies [773ad90]
  - @stynx-nyx/integration-adapter@1.3.1

## 1.3.0

### Minor Changes

- 1946efc: Angular 22. The Angular packages are built with @angular/compiler-cli 22.1.6, ng-packagr 22.1 and TypeScript 6.0.3, and their peer ranges move from `>=20.3.0 <22` to `>=22.0.0 <23`. Owner decision 2026-09-12: this ships as the 1.3.0 line. **1.3.x requires Angular 22**; applications on Angular 20 or 21 must stay on 1.2.x. Backend packages in the fixed group are re-released unchanged.

  The published declaration files of nine Angular packages also change: the previous ng-packagr 21 / TypeScript 5.9 toolchain dropped `| null` and `| undefined` from emitted generic type arguments (for example `Signal<ErrorBannerState>` where the source declares `Signal<ErrorBannerState | null>`, `InjectionToken<AuthProvider>` for `InjectionToken<AuthProvider | null>`). Angular 22 emits the types as written in the sources. Consumers that relied on the narrower, incorrect declarations will see new strict-null errors; the runtime behaviour is unchanged.

### Patch Changes

- a56760d: Dependency round 2026-09 (part 2): NestJS 11.2.3 workspace-wide (test and reference dependencies; peer ranges unchanged), AWS SDK 3.1068+, nestjs-cls 6.2.1, intl-messageformat 11.2.8, and the shared toolchain (eslint 10.5, typescript-eslint 8.61, swc 1.15.41, turbo 2.9.18, prettier 3.8.4, knip 6.16, typedoc-plugin-markdown 4.12, Docusaurus 3.10.2, react 19.2.7). No public API or runtime behaviour changes.
- e45bfb9: Dependency round 2026-09 (part 3, tooling majors): @types/node 24.13.4 across the publishable packages (tracking the Node 24 engine pin), testcontainers 12, commander 15 (ESM-only; consumed via require(esm) on Node 24), commitlint 21, lint-staged 17, eslint-plugin-jsdoc 63. No public API or runtime behaviour changes.
- e639fa0: Dependency round 2026-09: rebuild the Angular libraries with @angular/compiler-cli 21.2.20 (partial-compilation output embeds the compiler version), and advance the workspace advisory overrides (js-yaml 3.15.2/4.3.2, multer 2.3.0, svgo 3.3.5, smol-toml 1.7.1). No public API or runtime behaviour changes.
- 9df17e7: node-redis 5 -> 6 in @stynx-nyx/auth, idempotency, ratelimit, sessions and testing. The four Redis-backed stores now create their clients with `RESP: 2` explicitly, so the wire protocol, reply shapes and the Redis server requirement are exactly as in 1.2.x (node-redis 6 defaults to RESP3, which would otherwise require Redis >= 6 on the server side). Switching STYNX to RESP3 is a separate, documented decision. No public API or runtime behaviour changes.
- 1b41c89: Dependency round 2026-09 (test runner): the workspace test runner moves from vitest 3.2.7 to vitest 4.1.11 with @vitest/coverage-v8 4.1.11. Test-only change: the shared Vitest base config adopts the Vitest 4 pool options (`maxWorkers: 1` + `isolate: false` replaces `poolOptions.threads.singleThread`; `minWorkers` is dropped) with the same single-thread and per-file-fork behaviour, pins each package's coverage population to its own directory (Vitest 4 otherwise lets a sibling package whose directory name extends the current one leak into the report), and constructor mocks in four specs move to `function` implementations. Coverage thresholds are unchanged; the more accurate Vitest 4 remapping exposed previously uncounted gaps, which are closed by additional unit tests. No public API or runtime behaviour changes.
- Updated dependencies [1946efc]
- Updated dependencies [a56760d]
- Updated dependencies [e45bfb9]
- Updated dependencies [e639fa0]
- Updated dependencies [9df17e7]
- Updated dependencies [1b41c89]
  - @stynx-nyx/integration-adapter@1.3.0

## 1.2.0

### Unified Version Rebaseline

- Advance the canonical STYNX 1.x line to exact version 1.2.0 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.1.1

### Unified Version Rebaseline

- Re-establish the canonical STYNX 1.x line at exact version 1.1.1 for the complete 44-package fixed group without changing runtime behavior or public contracts.

## 1.0.0

### Patch Changes

- @stynx-nyx/integration-adapter@1.0.0

## 0.5.0

### Unified Version Rebaseline

- Align the STYNX root workspace and every public package on the shared 0.5.0 release line without changing runtime behavior or public contracts.

## 0.2.2

### Patch Changes

- cc0f53e: License and authorship metadata in manifests: SPDX `license: "BUSL-1.1"` and
  `author: "Antonio Augusto Russo <aarusso@nyxk.com.br>"` added to every
  publishable package.json. No runtime changes.
- Updated dependencies [cc0f53e]
  - @stynx-nyx/integration-adapter@0.2.2

## 0.2.1

### Patch Changes

- 41a2a8b: Relicense: per-package LICENSE pointer files now reference the Business
  Source License 1.1 (see the repository LICENSE for parameters); package
  manifests and tarballs pick the new license text up from this release.
- Updated dependencies [41a2a8b]
  - @stynx-nyx/integration-adapter@0.2.1

## 0.2.0

### Minor Changes

- 99afc50: Add deterministic digest, PAdES evidence, GovBR sandbox, and sequential signing helpers for adopter-side signature workflows.
- d06e01c: Add XMLDSig signing, verification, tamper-detection, and fiscal XML fixtures for adopter DCTFWeb and EFD-Reinf workflows.
- de034f7: Add Round 1 shared module scaffolds for PAdES signatures, PDF rendering,
  tenant-scoped feature flags, and external integration adapters.

### Patch Changes

- 745c2dd: Support PEC Round 2 adoption of shared signature, PDF, feature-flag, and integration adapter runtimes.
- Updated dependencies [745c2dd]
- Updated dependencies [de034f7]
  - @stynx-nyx/integration-adapter@0.2.0

## 0.2.0

- Add XMLDSig signing and verification helpers for DCTFWeb and EFD-Reinf shaped
  fiscal XML payloads.
- Add typed tamper-detection results and adopter-facing XMLDSig contract docs.
