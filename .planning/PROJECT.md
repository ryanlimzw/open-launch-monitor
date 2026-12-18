# OpenLaunch Monitor — Portrait DTL Expansion

## What This Is

OpenLaunch Monitor is a browser-based, 60 fps golf launch monitor for camera-based practice. The existing product supports Side-On (Face-On) capture for open areas and home nets. This project extends it with a selectable Portrait Down-the-Line (DTL) capture mode for driving-range bays where lateral room is unavailable.

The DTL mode will prioritize full-flight observation, shot shape, and carry estimation by tracking outdoor flight for roughly 1–3+ seconds rather than relying on only a few early observations. Both modes share camera ingestion, timestamp handling, aerodynamics, persistence, history, and common results presentation while using mode-specific setup, calibration, tracking, solving, and confidence logic.

## Core Value

Give golfers a practical phone-only launch-monitor workflow that adapts to the camera space they actually have, while being honest about uncertainty and preserving the existing Side-On experience.

## Users

- Golfers practicing in home nets or open areas with approximately 2.4–3.0 m of lateral room.
- Golfers at standard approximately 2.5–3.2 m driving-range bays where a camera cannot be placed beside the ball.
- Developers and testers validating camera geometry, timestamp correctness, and physics estimates through synthetic data and real-device checks.

## Existing Validated Capabilities

- ✓ Side-On/Face-On live camera capture and monitoring already exist.
- ✓ Ball detection, temporal tracking, calibration, measurement, and simulated flight are implemented.
- ✓ Shot history, IndexedDB persistence, export, settings, and common results UI exist.
- ✓ Vision processing uses a dedicated worker and real media timestamps rather than assuming a fixed frame interval.
- ✓ Vitest tests, synthetic inputs, browser smoke checks, and companion checks are present.

## Goals

1. Add a `cameraMode: 'side-on' | 'dtl'` abstraction without changing Side-On defaults or behavior.
2. Persist the selected mode and provide mode-specific setup guidance.
3. Implement Portrait DTL calibration, long-flight tracking, trajectory fitting, confidence reporting, and diagnostics incrementally.
4. Use actual presentation timestamps, support variable frame intervals/dropped frames, and expose rolling-shutter configuration where relevant.
5. Reuse/factor the existing aerodynamics engine so both modes share physical constants and flight integration.
6. Validate the DTL solver with synthetic shots, noise, variable frame timing, and truncated tracking windows.

## Non-Goals

- No native Capacitor, Swift, or Kotlin wrapper.
- No Top-Down or steep Rear-Quarter mode in this project.
- No direct dimple/spin-rotation detection at 60 fps.
- No heavy third-party computer-vision or ML dependency unless strictly justified.
- No removal or silent behavioral change to Side-On capture, calibration, tracking, or results.

## Phased Direction

### Phase 1 — Mode Abstraction and Compatibility

Introduce the camera-mode type, selector, persistence, setup branching, and shot tagging. Route existing Side-On logic behind the abstraction and prove zero regression through existing tests and focused mode tests.

### Phase 2 — DTL Physics Optimizer and Synthetic Validation

Implement SI-unit camera/world projection, RK4 aerodynamics integration, bounded Levenberg–Marquardt fitting, club-group priors, confidence-weighted residuals, covariance-derived carry bands, and synthetic regression cases for chip, iron fade, driver draw, and wedge flights.

### Phase 3 — DTL Calibration, IMU, and Optional Audio Timestamp

Add portrait setup guidance, DeviceMotion leveling with permission/fallback behavior, mat or alignment-stick calibration, target-line visualization, ball-size sanity checks, club-group selection, rolling-shutter configuration, and optional impact audio timing.

### Phase 4 — Predict-Then-Detect and Results Diagnostics

Implement early-flight and long-range corridor tracking, temporal frame differencing, confidence-weighted observations, optimizer integration, full-flight results, replay overlays, raw-vs-fitted diagnostics, and manual real-phone validation.

## Technical Reference Commitments

- Internal units are metres, seconds, kilograms, and radians; degrees and rpm are UI/configuration boundaries.
- World coordinates use +X right, +Y downrange, +Z up. Camera coordinates use standard pinhole +x image-right, +y image-down, +z forward.
- Projection must reject invalid depth and account for configured radial distortion where used.
- Observation sampling must hit exact timestamps; no hardcoded `1/60` and no `requestAnimationFrame`-only recorded-clip processing.
- DTL fitting parameters are ball speed, vertical launch angle, horizontal launch angle, spin magnitude, and spin-axis tilt, with bounded scaled optimization and weak priors on truncated tracks.
- Carry uncertainty must widen for short/pre-apex tracks and narrow as observation duration improves.
- The supplied projection and 7-iron-fade acceleration anchors are mandatory regression checks.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Split delivery into four phases | Isolate compatibility, math, calibration, and tracking risk | Pending implementation |
| Preserve Side-On behind a camera-mode abstraction | Avoid regressions and enable future camera angles | Pending implementation |
| Use long-flight DTL observations | DTL cannot reliably recover lateral behavior from only early frames | Pending implementation |
| Keep uncertainty visible | Full-flight fitting remains sensitive to cutoff, noise, and assumptions | Pending implementation |
| Prefer existing dependencies and pure modules | Keep the browser app maintainable and avoid heavy CV/ML additions | Pending implementation |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `$gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. “What This Is” still accurate? → Update if drifted

**After each milestone** (via `$gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-18 after initialization*
