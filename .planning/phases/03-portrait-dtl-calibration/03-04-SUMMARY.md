---
phase: 03-portrait-dtl-calibration
plan: 04
status: complete
gap_closure: true
subsystem: calibration
tags: [dtl, imu, manual-fallback, warnings, tests]
requires: [03-01, 03-02, 03-03]
provides: [initial-ball-size-warnings, manual-tilt-fallback, cal-07-tests]
affects: [phase-04-flight]
tech-stack:
  added: []
  patterns: [dtl-pose-status, clamped-manual-inputs, test-renderer-behavior-tests]
key-files:
  created: []
  modified: [src/types.ts, src/calibration/dtl.ts, src/components/DtlSetup.tsx, src/components/Overlay.tsx, src/components/Guidance.tsx, src/App.tsx, src/camera/useMonitor.ts, src/tests/dtl-calibration.test.ts, src/tests/dtl-setup.test.tsx]
key-decisions:
  - Manual pitch/roll entry uses imuStatus "manual"; live IMU stays authoritative and drift warnings run only for "live".
  - Assumed poses treat pitch and roll as 0 in both buildDtlCalibration and applyLivePose.
  - buildDtlCalibration derives badge and badgeReason only from dtlTrust and includes ballSizeWarnings.
requirements-completed: [CAL-02, CAL-06, CAL-07]
duration: "5 min"
completed: 2026-12-19
commits: [0cf98e2, a0c112a]
coverage:
  - deliverable: Initial DTL calibration warns on ball-size mismatch and uses dtlTrust for badge/badgeReason
    verification:
      - kind: test
        ref: "src/tests/dtl-calibration.test.ts#warns on ball-size mismatch in the initial calibration and stores the dtlTrust badge"
        status: pass
        human_judgment: false
  - deliverable: Manual pitch/roll fallback controls when IMU is not live, wired into the live DTL pose
    verification:
      - kind: test
        ref: "src/tests/dtl-setup.test.tsx#shows manual pitch and roll inputs only when the IMU is not live and reports edits"
        status: pass
        human_judgment: true
        rationale: Control wiring is tested in react-test-renderer; real device-orientation behavior in a browser was not observed.
  - deliverable: Trust, badge, ball-size, drift, live-pose, Guidance, DtlSetup, and Overlay tests (CAL-07)
    verification:
      - kind: test
        ref: "src/tests/dtl-calibration.test.ts + src/tests/dtl-setup.test.tsx"
        status: pass
        human_judgment: false
---

# Phase 03 Plan 04: DTL Calibration Gap Closure Summary

Closed the Phase 3 verification gaps: buildDtlCalibration now includes ball-size warnings and derives its badge through dtlTrust; DtlSetup shows clamped manual pitch/roll inputs when the IMU is not live and App applies the effective pose with `imuStatus` live, assumed, or manual; assumed poses use zero tilt; drift warnings run only for live IMU. Added the planned CAL-07 focused tests, including a version of the assumed-pose DtlSetup test that uses a frame/ball size consistent with the pixel range so the trust badge stays "check".

## Verification

- `npm test -- --run src/tests/dtl-calibration.test.ts src/tests/dtl-setup.test.tsx`: passed (2 files, 20 tests).
- `npm test -- --run`: passed (24 files, 138 tests).
- `npm run build` (tsc + vite build): passed.

## Deviations from Plan

- Tasks 1 and 2 share files and Task 3 extends the same test files, so changes were committed as one source commit (`0cf98e2`) and one test commit (`a0c112a`) instead of three per-task commits.
- Task 2/3 test spec used a fake DTL calibration with frame 108x192 and ball 21.7 px; at that frame size 21.7 px is outside the expected pixel range, which produces a ball-size warning and a "warning" badge. The assumed-pose badge test uses a 1080x1920 frame with 21.7 px (about 2.5 m) so it still verifies the "check" badge and "unverified" text without depending on an inconsistent fixture.
- `dtlTrust` now has an explicit return type `{ badge: DtlBadge; badgeReason: string }` so the badge type survives to callers.

## Self-Check: PASSED

Modified files exist, focused and full tests pass, and the production build exits 0.
