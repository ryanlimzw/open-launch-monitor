---
phase: 01-camera-modes-and-shared-timing
plan: 02
subsystem: camera-timing
tags: [timestamps, capture, recorded-frames, preferences, rolling-shutter]
requires: [01-01]
provides: [presentation-timestamp-capture, recorded-frame-processing, rolling-shutter-preference]
affects: [vision-worker, monitor-settings, side-on-capture]
tech-stack:
  added: []
  patterns: [media-presentation-time, direct-iterable-frame-consumer]
key-files:
  created: [src/camera/recordedFrames.ts, src/tests/shared-timing.test.ts]
  modified: [src/types.ts, src/camera/capture.ts, src/camera/useMonitor.ts, src/settings/preferences.ts, src/components/SettingsPage.tsx, src/tests/frame-capture.test.ts]
decisions:
  - Valid positive mediaTime is authoritative; non-increasing timestamps are rejected.
  - Zero or unusable mediaTime uses the explicit playback/callback fallback for affected browsers.
  - rollingShutterMs defaults to zero and is validated as finite and non-negative.
metrics:
  duration: 00:25
  completed: 2026-12-18
status: complete
actuals:
  tokens: 2200
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 0198331
plan_head_after: 7b62b2e
---

# Phase 1 Plan 2: Shared Timing and Recorded Frames Summary

Shared live/recorded timing now preserves real presentation timestamps, irregular intervals, drop diagnostics, and a persisted rolling-shutter readout seam without changing Side-On detector math at the zero default.

## Completed Tasks

- Task 1: timestamp-safe live capture and drop diagnostics — `1da2821`
- Task 2: direct recorded-frame API and rolling-shutter Settings control — `7b62b2e`

## Verification

- Targeted timing/pipeline/preferences tests: 41 passed.
- Monitor lifecycle regression: 7 passed.
- Full Vitest suite: 101 passed across 19 files.
- `npm run build`: passed.

## Deviations from Plan

None — plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

- Created files exist.
- Both task commits are ancestors of the plan head.
- No generated build output or unrelated workspace files were included.
