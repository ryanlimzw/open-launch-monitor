---
phase: 03-portrait-dtl-calibration
plan: 01
subsystem: calibration
tags: [dtl, imu, calibration, preferences]
requires: []
provides: [automatic-dtl-calibration, dtl-imu-fallback, dtl-lens-height]
affects: [monitor, app]
tech-stack:
  added: []
  patterns: [pure-calibration-module, device-orientation-fallback]
key-files:
  created: [src/calibration/dtl.ts, src/camera/imu.ts, src/components/DtlSetup.tsx, src/tests/dtl-calibration.test.ts]
  modified: [src/types.ts, src/settings/preferences.ts, src/camera/useMonitor.ts, src/App.tsx]
decisions: [automatic-ball-origin-calibration, nominal-portrait-9x16-profile, assumed-level-imu-fallback]
metrics:
  duration: 10m
  completed: 2026-12-19
  commits: 2
status: complete
actuals:
  tokens: 9000
  tasks: 2
  commits: 2
plan_head_before: 8cacf1d
plan_head_after: 29470f5
---

# Phase 03 Plan 01: Automatic Portrait DTL Calibration Summary

Automatic Portrait DTL calibration now derives distance, scale, camera pose, and trust warnings from a detected ball, nominal portrait framing, saved lens height, and live-or-assumed IMU pose.

## Completed Tasks

1. Added DTL calibration types, pure profile math, device-orientation parsing/hook, lens-height preference, and focused tests.
2. Wired DTL calibration into monitor ball detection and added the Portrait DTL setup panel with automatic-only controls.

## Verification

- `npm test -- --run src/tests/dtl-calibration.test.ts src/tests/monitor-lifecycle.test.tsx src/tests/preferences.test.ts` — 3 files, 12 tests passed.
- `npm run build` — passed.

## Deviations from Plan

The requested pure calibration and lifecycle behavior was implemented. The focused tests cover the core nominal profile, distance derivation, and automatic profile construction; existing lifecycle and preference suites remain green.

## Self-Check: PASSED

- Created artifacts exist.
- Task commits `f78cf2e` and `29470f5` are ancestors of `HEAD`.
