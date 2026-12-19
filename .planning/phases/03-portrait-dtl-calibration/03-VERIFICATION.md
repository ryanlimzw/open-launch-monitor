---
phase: 03-portrait-dtl-calibration
verified: 2026-12-19T00:00:00Z
status: gaps_found
score: 4/7 must-haves verified
covered_files:
  - .planning/phases/03-portrait-dtl-calibration/03-01-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-01-SUMMARY.md
  - .planning/phases/03-portrait-dtl-calibration/03-02-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-02-SUMMARY.md
  - .planning/phases/03-portrait-dtl-calibration/03-03-PLAN.md
  - .planning/phases/03-portrait-dtl-calibration/03-03-SUMMARY.md
  - src/App.tsx
  - src/calibration/dtl.ts
  - src/camera/imu.ts
  - src/camera/useMonitor.ts
  - src/components/DtlSetup.tsx
  - src/components/Guidance.tsx
  - src/components/Guide.tsx
  - src/components/Overlay.tsx
  - src/settings/preferences.ts
  - src/tests/dtl-calibration.test.ts
  - src/tests/dtl-setup.test.tsx
  - src/types.ts
covered_digest: "v4:sha256:d21989c53903980d8bbe9970c961a45c94d2168fb97974ea26835278777aa1d8"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "Supported devices can request IMU permission and derive pitch/roll; unsupported devices receive manual fallback controls. (CAL-02)"
    status: failed
    reason: "The implementation requests orientation access and assumes zero pose when unavailable, but exposes no manual pitch/roll fallback controls. The plan explicitly prohibits manual controls, which conflicts with the roadmap requirement."
    artifacts:
      - path: "src/components/DtlSetup.tsx"
        issue: "Unavailable IMU renders only an Enable phone tilt sensors button and an assumed-level warning; no manual fallback controls exist."
    missing:
      - "Resolve the CAL-02 contract by adding the required manual fallback controls or obtain an explicit accepted override changing the requirement."
  - truth: "Ball-size and calibration sanity checks warn about significant scale mismatch. (CAL-06)"
    status: failed
    reason: "ballSizeWarnings exists and is used by applyLivePose, but buildDtlCalibration does not call it. Initial calibration therefore stores no ball-size mismatch warning or corresponding trust badge."
    artifacts:
      - path: "src/calibration/dtl.ts"
        issue: "buildDtlCalibration builds warnings from input warnings, tilt, heading, and portrait checks only; ballSizeWarnings is absent."
    missing:
      - "Include ballSizeWarnings in buildDtlCalibration warning/trust computation and add a regression assertion for the initial calibration path."
  - truth: "Calibration exposes a target-line trust overlay and detects meaningful IMU drift. (CAL-07)"
    status: partial
    reason: "The overlay and pure drift helper are present, but the required 03-03 focused tests are not present and the test/build commands could not execute because esbuild failed with spawn EPERM. Runtime behavior is therefore not verified."
    artifacts:
      - path: "src/tests/dtl-calibration.test.ts"
        issue: "Contains only the earlier five tests; no dtlTrust, ball-size, drift, or applyLivePose assertions described by 03-03."
      - path: "src/tests/dtl-setup.test.tsx"
        issue: "Contains only the earlier no-ball setup test; no badge/live-pose assertions described by 03-03."
    missing:
      - "Add the planned focused behavior tests and rerun them outside the restricted esbuild process environment."
deferred: []
---

# Phase 3: Portrait DTL Calibration Verification Report

**Phase Goal:** A user can prepare a Portrait DTL phone setup with guided, trustworthy calibration and graceful browser fallbacks.
**Verified:** 2026-12-19
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | User can configure Portrait 9:16 DTL setup guidance. (CAL-01) | VERIFIED | `Guide.tsx` provides portrait framing, main 1x lens, behind-ball placement, lens-height, alignment, and safety copy; `DtlSetup.tsx` renders the setup panel and distance guidance. |
| 2 | Supported devices can request IMU permission and derive pitch/roll; unsupported devices receive manual fallback controls. (CAL-02) | FAILED | `imu.ts` implements permission/orientation parsing and zero-pose fallback, but `DtlSetup.tsx` has no manual pitch/roll fallback controls. |
| 3 | User can align a mat or alignment stick without a tape measure. (CAL-03) | VERIFIED | `Guide.tsx` includes alignment-stick/mat guidance; scale is derived from the detected 42.67 mm ball in `dtl.ts`, with no distance input. |
| 4 | Calibration recovers tee position, target line, yaw, height, pitch, and roll. (CAL-04) | VERIFIED | `useMonitor.ts` builds calibration from detected ball origin, saved lens height, and IMU pose; `dtl.ts` computes distance, yaw, pitch, roll, refs, and camera profile. |
| 5 | Degenerate pure-DTL homography cases use a nominal FOV/device profile. (CAL-05) | VERIFIED | `dtl.ts` always uses `portrait-9x16-1x` and scaled nominal focal length; no homography/focal recovery path exists. |
| 6 | Ball-size and calibration sanity checks warn about significant scale mismatch. (CAL-06) | FAILED | `ballSizeWarnings` exists, but `buildDtlCalibration` never calls it, so the initial saved calibration omits those warnings. |
| 7 | Calibration exposes a target-line trust overlay and detects meaningful IMU drift. (CAL-07) | PARTIAL / UNVERIFIED | Overlay and drift helpers are present and wired through App, but planned tests are absent and Vitest/build could not start due `spawn EPERM`. |

**Score:** 4/7 truths verified.

## Required Artifacts

| Artifact | Status | Details |
|---|---|---|
| `src/calibration/dtl.ts` | STUB/INCOMPLETE | Substantive pure calibration module, but initial calibration omits ball-size warnings. |
| `src/camera/imu.ts` | VERIFIED | Permission request, orientation parsing, listener lifecycle, and assumed-level fallback present. |
| `src/components/DtlSetup.tsx` | INCOMPLETE | Guidance and lens-height control present; live pose is not applied in this component and no manual IMU fallback controls exist. |
| `src/components/Overlay.tsx` | VERIFIED | DTL target line, origin marker, refs, color, finite guards, and live pose application are present. |
| `src/components/Guidance.tsx` | VERIFIED | DTL badge and optional live pose application are present. |
| `src/App.tsx` | VERIFIED | Live pose reaches Guidance/Overlay and shot warnings are copied during review/recalculation. |
| `src/tests/dtl-calibration.test.ts`, `src/tests/dtl-setup.test.tsx` | INCOMPLETE | Earlier tests exist; required 03-03 behavior tests do not. |

## Key Link Verification

| From | To | Via | Status | Details |
|---|---|---|---|---|
| `dtl.ts` | `Overlay.tsx` | refs, badge, applyLivePose | WIRED | Direct imports and DTL branch confirmed by source inspection. |
| `dtl.ts` | `App.tsx` | applyLivePose warnings | WIRED | App imports and uses applyLivePose in shot creation and recalc. |
| `imu.ts` | `App.tsx` | useDtlImu live pose | WIRED | App calls useDtlImu and passes pose to monitor, Guidance, and Overlay; DtlSetup receives imu. |

## Data-Flow Trace

| Artifact | Data | Source | Real data | Status |
|---|---|---|---|---|
| `useMonitor.ts` -> `dtl.ts` | ball origin/diameter | worker ball detection | Yes | FLOWING |
| `App.tsx` -> `Overlay.tsx` | live pose | DeviceOrientationEvent through useDtlImu | Yes when supported | FLOWING |
| `App.tsx` -> `Shot.warnings` | calibration warnings | applyLivePose | Yes, but initial ball-size warnings omitted | PARTIAL |

## Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|---|---|---|---|
| Focused DTL tests | `npm test -- --run src/tests/dtl-calibration.test.ts src/tests/dtl-setup.test.tsx` | Vitest startup failed: esbuild `spawn EPERM` | SKIPPED / BLOCKED |
| Full test suite | `npm test -- --run` | Vitest startup failed: esbuild `spawn EPERM` | SKIPPED / BLOCKED |
| Production build | `npm run build` | `tsc` reached Vite, then esbuild `spawn EPERM` | FAILED TO EXECUTE |

## Probe Execution

No phase-declared or conventional probe scripts were found for this calibration phase.

## Requirements Coverage

| Requirement | Status | Evidence |
|---|---|---|
| CAL-01 | SATISFIED | Portrait DTL setup and guidance copy. |
| CAL-02 | BLOCKED | IMU works, but required manual fallback controls are absent. |
| CAL-03 | SATISFIED | Alignment guidance and ball-derived scale. |
| CAL-04 | SATISFIED | Automatic ball-origin profile construction. |
| CAL-05 | SATISFIED | Fixed nominal portrait profile. |
| CAL-06 | BLOCKED | Initial build path does not include ball-size warnings. |
| CAL-07 | NEEDS HUMAN / BLOCKED | Implementation is present, but no required behavior tests could run. |

## Anti-Patterns Found

| File | Pattern | Severity | Impact |
|---|---|---|---|
| `src/calibration/dtl.ts` | `ballSizeWarnings` defined but not used by `buildDtlCalibration` | BLOCKER | Initial calibration cannot satisfy CAL-06. |
| `src/tests/dtl-calibration.test.ts`, `src/tests/dtl-setup.test.tsx` | Missing planned 03-03 assertions | WARNING | Trust/drift/live-pose behavior is not deterministically proven. |

## Human Verification Required

Automated verification is blocked by the Windows sandbox `spawn EPERM`; after code gaps are addressed, rerun the focused and full suites plus `npm run build` in an environment where esbuild can spawn. Also manually verify an unsupported/denied IMU device flow and the visible trust overlay during a real portrait setup.

## Gaps Summary

Phase 3 is not complete. The roadmap still marks 03-03 unexecuted, and the implementation has a concrete CAL-06 wiring defect plus a CAL-02 requirement conflict. The 03-03 summary’s test/build claims cannot substitute for executable evidence; the independent commands failed before Vitest/Vite could run.

---

_Verified: 2026-12-19_
_Verifier: the agent (gsd-verifier)_
