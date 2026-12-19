---
phase: 03-portrait-dtl-calibration
verified: 2026-12-19T10:00:00Z
status: human_needed
score: 3/7 must-haves verified
covered_files:
  - .planning/phases/03-portrait-dtl-calibration/03-01-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-01-SUMMARY.md
  - .planning/phases/03-portrait-dtl-calibration/03-02-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-02-SUMMARY.md
  - .planning/phases/03-portrait-dtl-calibration/03-03-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-03-SUMMARY.md
  - .planning/phases/03-portrait-dtl-calibration/03-04-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-04-SUMMARY.md
  - src/App.tsx
  - src/calibration/dtl.ts
  - src/camera/imu.ts
  - src/camera/useMonitor.ts
  - src/components/DtlSetup.tsx
  - src/components/Guidance.tsx
  - src/components/Overlay.tsx
  - src/tests/dtl-calibration.test.ts
  - src/tests/dtl-setup.test.tsx
  - src/types.ts
covered_digest: "v4:sha256:0b76e92eeed1f82e35dc9e0b17f959004172afa63d7f1921689cb907cb8dbbe6"
behavior_unverified: 4
overrides_applied: 0
behavior_unverified_items:
  - truth: "CAL-02 IMU permission and manual fallback"
    test: "Run focused DTL setup tests through live, denied, and unsupported IMU states."
    expected: "Live IMU hides inputs; unavailable IMU shows clamped pitch/roll inputs wired into the DTL pose."
    why_human: "Vitest could not start because esbuild failed to spawn."
  - truth: "CAL-04 automatic profile recovery"
    test: "Run focused calibration tests and complete calibration from a detected ball."
    expected: "Derived distance, origin, target line/yaw, lens height, pitch, and roll are stored."
    why_human: "The state-producing tests were not executed."
  - truth: "CAL-06 ball-size sanity warnings"
    test: "Run dtl-calibration.test.ts with nominal, 12 px, 40 px, and 5 px balls."
    expected: "Mismatch warnings and trust badges are stored on initial calibration."
    why_human: "Vitest was blocked at startup."
  - truth: "CAL-07 trust overlay and IMU drift"
    test: "Run focused tests and inspect the overlay during live pose drift."
    expected: "Target line/origin/status render and drift changes the badge and warning."
    why_human: "Tests/build were blocked; visual behavior also needs human confirmation."
human_verification:
  - test: "In an environment where esbuild can spawn, run focused tests, the full suite, and npm run build; manually check denied/unsupported IMU and the trust overlay."
    expected: "All checks pass and the UI shows fallback controls, trust badge, target line, and drift warning."
    why_human: "The available environment returns esbuild Error: spawn EPERM before Vitest/Vite execution."
---

# Phase 3: Portrait DTL Calibration Verification Report

**Phase Goal:** A user can prepare a Portrait DTL phone setup with guided, trustworthy calibration and graceful browser fallbacks.
**Verified:** 2026-12-19
**Status:** HUMAN_NEEDED
**Re-verification:** Yes — after gap-closure plan 03-04

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | Portrait 9:16 setup guidance (CAL-01) | VERIFIED | `Guide.tsx` and `DtlSetup.tsx` provide portrait, 1x rear lens, behind-ball, lens-height, alignment, distance, and safety guidance. |
| 2 | IMU permission and unsupported-device fallback (CAL-02) | PRESENT_BEHAVIOR_UNVERIFIED | `imu.ts`, manual inputs in `DtlSetup.tsx`, and `App.tsx` manual pose wiring exist; focused tests could not start. |
| 3 | Mat/alignment-stick setup without tape (CAL-03) | VERIFIED | Guidance documents alignment and `dtl.ts` derives scale/distance from ball diameter. |
| 4 | Automatic origin/target/yaw/height/pitch/roll recovery (CAL-04) | PRESENT_BEHAVIOR_UNVERIFIED | `useMonitor.ts` calls `buildDtlCalibration` from detection, preference, and pose; runtime transition was not exercised. |
| 5 | Nominal profile for degenerate DTL homography (CAL-05) | VERIFIED | Fixed `portrait-9x16-1x` profile and scaled nominal focal length; no homography recovery path. |
| 6 | Ball-size sanity warnings (CAL-06) | PRESENT_BEHAVIOR_UNVERIFIED | `buildDtlCalibration` now calls `ballSizeWarnings` and `dtlTrust`; regression fixtures exist but Vitest was blocked. |
| 7 | Trust overlay and meaningful IMU drift (CAL-07) | PRESENT_BEHAVIOR_UNVERIFIED | Overlay/guidance/live-pose/drift code and focused tests exist and are wired; execution and visual behavior remain unverified. |

**Score:** 3/7 truths verified (4 present, behavior-unverified)

## Required Artifacts

| Artifact | Status | Details |
|---|---|---|
| `src/calibration/dtl.ts` | VERIFIED | Pure calibration, warning, trust, drift, and live-pose logic; initial ball-size warnings are wired. |
| `src/camera/imu.ts` | VERIFIED | Permission request, parsing, listener lifecycle, and zero-pose fallback. |
| `src/components/DtlSetup.tsx` | VERIFIED | Guidance, lens height, manual fallback inputs, no-ball message, and badge rendering. |
| `src/components/Overlay.tsx` / `Guidance.tsx` | VERIFIED | DTL target line, origin, status, and live pose paths. |
| `src/App.tsx` / `useMonitor.ts` | VERIFIED | Manual/live/assumed pose is wired into calibration and presentation. |
| Focused test files | PRESENT, UNEXECUTED | Required assertions exist; Vitest could not load Vite config. |

## Key Link Verification

| From | To | Via | Status | Details |
|---|---|---|---|---|
| `useMonitor.ts` | `dtl.ts` | `buildDtlCalibration` | WIRED | Import and call at source lines 18 and 217. |
| `dtl.ts` | `DtlSetup.tsx` | `applyLivePose`, badge, warnings | WIRED | Imported and used. |
| `App.tsx` | `Overlay.tsx` / `Guidance.tsx` | `dtlPose` | WIRED | Imported and passed in preview composition. |
| `DtlSetup.tsx` | `App.tsx` | `onManualTiltChange` | WIRED | Passed as `setManualTilt`; App derives `dtlPose`. |

The generic key-link query returned false negatives because it searched for literal target references; manual inspection confirms these links.

## Data-Flow Trace

| Artifact | Data | Source | Real data | Status |
|---|---|---|---|---|
| `useMonitor.ts` -> `dtl.ts` | ball origin/diameter | worker detection | Yes | FLOWING |
| `App.tsx` -> `Overlay.tsx` | live/manual/assumed pose | device orientation or user input | Yes when available | FLOWING |
| `dtl.ts` -> `DtlSetup.tsx` | warnings/badge | derived ball scale and pose | Yes | FLOWING |

## Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|---|---|---|---|
| Focused DTL tests | `npm test -- --run src/tests/dtl-calibration.test.ts src/tests/dtl-setup.test.tsx` | Exit 1: Vite config load failed with `Error: spawn EPERM` in `node_modules/esbuild` before Vitest ran. | BLOCKED |
| Full test suite | `npm test -- --run` | Exit 1: same esbuild `spawn EPERM` startup error. | BLOCKED |
| TypeScript | `npx tsc --noEmit` | Exit 0. | PASS |
| Production build | `npm run build` | `prebuild` and `tsc` reached Vite; Vite failed with esbuild `spawn EPERM`. | BLOCKED |

## Probe Execution

No phase-declared or conventional `probe-*.sh` scripts were found.

## Requirements Coverage

| Requirement | Status | Evidence |
|---|---|---|
| CAL-01 | SATISFIED | Source guidance evidence. |
| CAL-02 | NEEDS HUMAN | Wiring present; focused runtime test blocked. |
| CAL-03 | SATISFIED | Alignment guidance and ball-derived scale. |
| CAL-04 | NEEDS HUMAN | Profile wiring present; runtime test blocked. |
| CAL-05 | SATISFIED | Fixed nominal profile. |
| CAL-06 | NEEDS HUMAN | Warning call and fixtures present; regression blocked. |
| CAL-07 | NEEDS HUMAN | Trust/drift/overlay present; execution/visual check blocked. |

## Anti-Patterns Found

No unreferenced `TBD`, `FIXME`, or `XXX` marker was found in the phase implementation files. No blocker anti-pattern was identified.

## Human Verification Required

Run the focused suite, full suite, and build where esbuild is permitted to spawn, then manually verify unsupported/denied IMU fallback and the visible DTL trust overlay during portrait setup.

## Gaps Summary

The two prior implementation gaps are closed: initial ball-size warnings/trust are wired, manual pitch/roll fallback is present, and the planned focused tests exist. PASSED cannot be claimed because required Vitest/Vite checks were blocked before execution by Windows esbuild `spawn EPERM`.

---

_Verified: 2026-12-19_
_Verifier: the agent (gsd-verifier)_
