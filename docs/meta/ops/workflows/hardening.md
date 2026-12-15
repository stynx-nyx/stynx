# hardening

Reference page for `.github/workflows/hardening.yml`
("Hardening").

Scheduled k6 load scenarios against the reference stack.

## Triggers

Weekly cron (Monday 04:00 UTC) and manual dispatch.

## Jobs

- `k6`

## Credentials

The workflow `GITHUB_TOKEN` (GitHub Packages read).

## Notes

Not a pull-request gate.

The scheduled and manually dispatched runs serialize on the ref. A newer run
does not cancel an active hardening measurement.

The upload scenario sets `STYNX_K6_STORAGE_PRESIGN_P99_MS=50`, retaining
the existing accepted limit `storage_presign_duration_ms` p99 < 50 ms and
the scenario default.
A historical run configured with 500 ms does not prove the 50 ms limit.
This component threshold remains part of the existing scenario gates; it
does not establish complete protected-endpoint p50/p95 coverage.
