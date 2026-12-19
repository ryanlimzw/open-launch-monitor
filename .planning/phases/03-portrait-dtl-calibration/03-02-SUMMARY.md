---
phase: 03-portrait-dtl-calibration
plan: 02
subsystem: calibration
tags: [dtl, setup, distance-guidance, react, vitest]
requires: [03-01]
provides: [portrait-dtl-setup-guidance, phone-distance-guide]
affects: [03-03]
tech-stack:
  added: []
  patterns: [pure distance guidance, mode-specific guide cards]
key-files:
  created: [src/tests/dtl-setup.test.tsx]
  modified: [src/camera/mode.ts, src/components/Guide.tsx, src/calibration/dtl.ts, src/components/DtlSetup.tsx, src/tests/camera-mode.test.ts, src/tests/dtl-calibration.test.ts]
decisions:
  - "Keep phone distance advisory and derive minimum distance from saved lens height."
metrics:
  duration: "2026-12-19"
  completed: 2026-12-19
  commits: 2
  plan_head_before: b9da8a5
  plan_head_after: 8f0af89
status: complete
actuals:
  tokens: 4200
  tasks: 2
  commits: 2
---

# Phase 03 Plan 02: Portrait DTL setup guidance summary

Portrait DTL setup now explains portrait framing, lens choice, safe placement, alignment, lens height, and advisory phone distance, with live ball-size guidance in the calibration panel.

## Completed Tasks

- Expanded DTL mode copy and guide cards while preserving Side-On copy.
- Added pure `phoneDistanceGuide` and `dtlTargetPxRange` helpers and rendered their live status in `DtlSetup`.
- Added mode, calibration, and component coverage for the new behavior.

## Verification

- `npm test -- --run src/tests/camera-mode.test.ts` — passed.
- `npm test -- --run src/tests/dtl-calibration.test.ts src/tests/dtl-setup.test.tsx` — passed.
- `npm test -- --run` — 24 files, 123 tests passed.
- `npm run build` — passed.

## Deviations from Plan

None — plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

Summary and both task commits exist in the current branch; no 03-03 files were modified.
