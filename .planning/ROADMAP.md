# Roadmap

## Overview

The roadmap uses Vertical MVP delivery. Each phase produces a usable, testable increment while preserving the existing Side-On path.

### Phase 1: Camera Modes and Shared Timing
**Goal:** Users can select and persist Side-On or DTL mode, and both modes flow through a shared timestamp-safe shot model without changing Side-On behavior.
**Mode:** mvp
**Requirements:** MODE-01, MODE-02, MODE-03, MODE-04, MODE-05, CAP-01, CAP-02, CAP-03, CAP-04, CAP-05
**Plans:** 3/3 plans complete
Plans:
- [x] 01-03-PLAN.md

**Wave 1:**
- [x] 01-01-PLAN.md — Camera mode selection, persistence, Side-On compatibility, and mode-tagged results
**Wave 2 (blocked on Wave 1):**
- [x] 01-02-PLAN.md — Shared timestamp timing, recorded frames, and rolling-shutter settings
**Success Criteria**:
1. A user can select Side-On or DTL and the choice survives reload.
2. Existing Side-On tests and core capture behavior pass unchanged.
3. Saved shots carry a camera-mode tag and common persistence/results code accepts both modes.
4. Shared frame handling uses actual timestamps, preserves dropped-frame gaps, and exposes rolling-shutter configuration.

### Phase 2: DTL Physics and Synthetic Solver
**Goal:** DTL observations can be projected and fit against the shared aerodynamics model with bounded, uncertainty-aware results.
**Mode:** mvp
**Requirements:** PHY-01, PHY-02, PHY-03, PHY-04, PHY-05, PHY-06, PHY-07, PHY-08
**Plans:** 3/3 plans complete
Plans:
- [x] 02-01-PLAN.md — Shared SI physics, DTL projection, and exact-timestamp RK4 foundations
- [x] 02-02-PLAN.md — Bounded LM fitting, diagnostics, and uncertainty bands
- [x] 02-03-PLAN.md — Synthetic flight matrix and degraded-evidence regression validation
**Success Criteria**:
1. Projection and aerodynamic integration match the supplied camera and 7-iron-fade anchors.
2. The bounded LM solver fits synthetic chip, iron fade, driver draw, and wedge cases without unphysical parameters.
3. Tests cover pixel noise, variable frame intervals, dropped frames, and 0.5/1.5/2.5/3.5 second cutoffs.
4. Results include carry bands and confidence that widen on short/pre-apex tracks and narrow with longer tracks.

### Phase 3: Portrait DTL Calibration
**Goal:** A user can prepare a Portrait DTL phone setup with guided, trustworthy calibration and graceful browser fallbacks.
**Mode:** mvp
**Requirements:** CAL-01, CAL-02, CAL-03, CAL-04, CAL-05, CAL-06, CAL-07
**Plans:** 4/4 plans executed
Plans:
**Wave 1**
- [x] 03-01-PLAN.md

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-02-PLAN.md

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-03-PLAN.md
**Gap closure:**
- [x] 03-04-PLAN.md
**Success Criteria**:
1. DTL setup guidance covers portrait framing, behind-ball placement, lens choice, and safe range setup.
2. Supported devices can request IMU permission and derive pitch/roll; unsupported devices receive manual fallback controls.
3. Mat/alignment-stick calibration produces a target-line overlay, tee estimate, and usable camera profile.
4. Degenerate homography, ball-size mismatch, and IMU drift cases produce actionable warnings rather than unstable calibration.

### Phase 4: Predictive Tracking, Results, and Companion Path
**Goal:** DTL shots can be tracked through early and long flight, reviewed with diagnostics, and visualized post-shot on a Companion device.
**Mode:** mvp
**Requirements:** TRK-01, TRK-02, TRK-03, TRK-04, TRK-05, TRK-06, COMP-01, COMP-02, COMP-03, COMP-04, COMP-05
**Success Criteria**:
1. Early frames establish tee position and launch direction, then tracking uses a predicted corridor and confidence-weighted frame deltas.
2. DTL results show carry, apex, curve/landing information, tracked duration, confidence, and limitations.
3. Replay diagnostics overlay raw centroids, fitted path, timestamps, cutoff, RMSE, and convergence status.
4. The Companion shows a post-shot path illustration for compatible Side-On and DTL shots, with a clear low-confidence/unavailable state.
5. The primary capture device does not render the Companion-only path graphic.

## Coverage

All v1 requirements are assigned to exactly one phase. Deferred V2 items remain outside this milestone.

## Execution Order

1. Complete Phase 1 and verify Side-On compatibility before changing DTL behavior.
2. Complete Phase 2 as pure math and synthetic validation before relying on real camera tracking.
3. Complete Phase 3 with browser permission and device fallbacks.
4. Complete Phase 4 and perform real-phone driving-range validation.
