---
adr_id: ADR-PROGRAM-0001
title: STYNX 3.x consumer program for DETRAN and TEAT (Owner decisions D1–D7)
status: accepted
date: 2026-12-15
authors: ['Architect']
tags: [program, release, consumers, ci, owner-decision]
---

# ADR-PROGRAM-0001 — STYNX 3.x consumer program (D1–D7)

On 2026-12-15 the Owner accepted the seven recommendations of the STYNX
diagnosis and work plan for its two consumers, `aarusso-nyx/detran` (suite,
pinned to STYNX 1.5.3) and `aarusso-nyx/detran-teat` (TEAT, on 1.0.x/0.5.0),
and asked for the phases to be executed.

## Context

STYNX `main` is on 3.0.0 (ESM-only backend, 47-package fixed group). The
DETRAN asks #317, #318 and #320 (tracker #319) were delivered in 1.6.0/1.6.1
but stay open because no consumer adopted 1.6.x. Both consumers carry local
workarounds for STYNX defects that are still present in 3.0.0: idempotency
replays 4xx responses, auth accepts one audience, `stynxIntlDate` shifts
date-only values by one day west of UTC, health probes are not public under a
global guard (#429, #424), `StynxAuthGuard` trusts the token's tenant (#428),
and `stynx migrate` only finds platform migrations inside this monorepo
(#423). Pull-request CI runs no unit tests, and the weekly audit lane has been
red since 2026-10-05.

## Decision

1. **D1 — one supported line.** Consumers are supported on 3.x only. No 1.6.x
   backport line is opened.
2. **D2 — re-baseline the DETRAN asks.** #317, #318, #320 and #319 are
   re-baselined against 3.x and close on DETRAN acceptance there.
3. **D3 — adoption order.** DETRAN adopts 3.x first, TEAT second; the
   1.5 → 3.x migration guide is written from the DETRAN adoption.
4. **D4 — S10 typed queries later.** The S10 typed-query port
   (`rescue/2026-12-15/flow-sm09-main`, mining
   `rescue/2026-12-15/s10-typed-queries`) follows the consumer-fix release.
5. **D5 — unit tests gate pull requests.** `ci.yml` runs the unit tier on
   pull requests in addition to the signed local RC closure.
6. **D6 — next release is 3.1.0.** The S10 SM-05/SM-12 changes ship as the
   minor their changeset asks for, together with the consumer fixes; the
   3.0.1 patch of PR #420 is not released.
7. **D7 — reduce manual governance overhead.** Mechanical rebinds (trace
   projection, public API baselines, manifest freeze) are to be automated or
   folded into the change that causes them, without weakening any gate.

## Consequences

- Phase 1 lands the consumer fixes with regressions, the trace and baseline
  rebinds, and a 3.1.0 changeset; fixed-group peer ranges move to
  `workspace:^` so a minor no longer forces a major.
- Publication of 3.1.0 still needs its own Owner `FORBID-PUBLISH` receipt and
  release scope; the D5 workflow change needs an Owner
  `FORBID-CI-WITHOUT-ADR` receipt for its exact commit. This ADR authorizes
  neither.
- Branches superseded by `main` or by this program are archived as tags and
  removed only by the Owner.

## Amendment 2026-12-15 — adoption findings folded into 3.1.0

Adapting DETRAN and TEAT to the 3.1.0 candidate surfaced five more gaps,
closed in the same release:

- `AuthContextGuard` (backend) honours `@Public()` and answers
  `InvalidCredentialError` with 401 instead of 500.
- `@stynx-nyx/health` gains `readinessDetails` (`'expose'` default, `'omit'`
  for public deployments) so a public `/readyz` need not leak dependency
  errors.
- `@stynx-nyx/core` gains `requestId.mintWhenAbsent`. This narrows the
  "never synthesise a request id" rule (SM-15) only for routes a consumer
  lists explicitly, for callers that cannot send `X-Request-Id` (external
  webhooks, `EventSource`). Minted ids are UUIDv7, echoed and flagged as
  `requestIdServerMinted`; an invalid header is still rejected and the
  default stays strict.
- `@stynx-nyx/idempotency` gains `fingerprintMismatchCode`, so a consumer
  catalogue code can accompany the 409/422 key-reuse error.
