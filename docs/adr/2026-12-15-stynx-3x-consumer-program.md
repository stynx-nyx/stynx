---
adr_id: ADR-PROGRAM-0001
title: STYNX 3.x consumer program for DETRAN and TEAT (Owner decisions D1–D7)
status: accepted
date: 2026-12-15
authors: ['Owner']
tags: [program, release, consumers, ci, owner-decision]
---

# ADR-PROGRAM-0001 — STYNX 3.x consumer program (D1–D7)

**Decision owner:** Owner.

On 2026-12-15 the Owner accepted a program for the two STYNX consumers,
`aarusso-nyx/detran` (suite, pinned to STYNX 1.5.3) and
`aarusso-nyx/detran-teat` (TEAT, on 1.0.x/0.5.0). The decisions below are the
Owner's current decisions of 2026-12-15 16:18Z; they supersede the earlier
wording of this record from the same day.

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
3. **D3 — adoption order.** DETRAN migrates to 3.x first, TEAT second; the
   1.5 → 3.x migration guide is written from the DETRAN adoption.
4. **D4 — typed queries abandoned (Owner, 2026-12-15 18:03Z).** The S10
   campaign and the intent to adopt typed queries across STYNX are abandoned;
   the S10 branch is deleted and no typed-query port is planned. This
   supersedes the earlier D4 ("S10 typed queries after 3.1.0"). The
   `defineQuery` mechanism already on `main` is left as it is; the S10
   SM-05/SM-12 GUC-dialect changes already on `main` still ship in 3.1.0.
5. **D5 — verification is local only.** Unit, integration and build
   verification runs locally ("local RC": `pnpm ci:stynx`, and
   `pnpm release:check` before a release). Pull-request CI gets no unit or
   integration test jobs; it keeps install, lint, typecheck, migration lint,
   semantic PR title, package policy, dependency audit and docs.
6. **D6 — next release is 3.1.0.** The S10 SM-05/SM-12 changes ship as the
   minor their changeset asks for, together with the consumer fixes; the
   3.0.1 patch of PR #420 is not released.
7. **D7 — remove DEVAI completely.** The first complete action of the program
   is to remove the DEVAI governance framework (`@aarusso-nyx/devai`, its
   constitution, role and receipt machinery, signed local RC and evidence
   chain) from STYNX. Product checks keep running as plain repository
   scripts. The consumers (`detran`, `detran-teat`) are not changed by this
   step for now.

## Consequences

- The DEVAI adoption, local-RC and release-campaign records were removed with
  the framework; the product and engineering ADRs moved to `docs/adr/`. See
  git history for the removed records.
- Phase 1 lands the consumer fixes with regressions, the public API baseline
  updates and a 3.1.0 changeset; fixed-group peers stay `workspace:*` and
  `pnpm version-packages` corrects Changesets' peer over-promotion to a minor.
- 3.1.0 is published from a clean `pnpm release:check` run through the
  Changesets publication path.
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
