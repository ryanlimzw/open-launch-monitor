# Requirements

## v1 Requirements

### Mode and compatibility

- [x] **MODE-01**: User can select Side-On or Portrait DTL capture mode.
- [x] **MODE-02**: Selected camera mode persists across sessions.
- [x] **MODE-03**: Existing Side-On behavior and defaults remain regression-free.
- [x] **MODE-04**: Saved shots record their originating camera mode.
- [x] **MODE-05**: Setup guidance changes based on the selected mode.

### Shared capture and timing

- [x] **CAP-01**: Shared capture uses actual frame presentation timestamps.
- [x] **CAP-02**: Processing handles variable frame intervals and dropped frames.
- [x] **CAP-03**: Recorded clips are processed frame-by-frame rather than through `requestAnimationFrame` alone.
- [x] **CAP-04**: Rolling-shutter readout duration is configurable.
- [x] **CAP-05**: History, persistence, aerodynamics, and results infrastructure remain reusable by both modes.

### DTL calibration

- [ ] **CAL-01**: User can configure Portrait 9:16 DTL setup guidance.
- [ ] **CAL-02**: IMU pitch/roll leveling works when supported and falls back cleanly when unavailable.
- [ ] **CAL-03**: User can align a mat or alignment stick without a tape measure.
- [ ] **CAL-04**: Calibration recovers or accepts tee position, target line, yaw, height, pitch, and roll.
- [ ] **CAL-05**: Degenerate pure-DTL homography cases use nominal FOV/device profiles instead of unstable focal-length recovery.
- [ ] **CAL-06**: Ball-size and calibration sanity checks warn about significant scale mismatch.
- [ ] **CAL-07**: Calibration exposes a target-line trust overlay and detects meaningful IMU drift.

### DTL physics and fitting

- [x] **PHY-01**: Shared aerodynamics use SI units internally and configurable environmental conditions.
- [x] **PHY-02**: DTL projection supports the specified world/camera conventions and rolling-shutter timing.
- [x] **PHY-03**: RK4 integration samples exact observation timestamps and computes offline landing/carry.
- [x] **PHY-04**: Bounded LM fitting estimates speed, VLA, HLA, spin, and spin-axis tilt.
- [x] **PHY-05**: Solver uses confidence weighting, robust residuals, club priors, scaling, bounds, and multi-start.
- [x] **PHY-06**: Solver returns carry band, curve confidence, tracked duration, estimated tracked distance, RMSE, and convergence status.
- [x] **PHY-07**: Uncertainty widens for short or pre-apex tracks and narrows with longer observation.
- [x] **PHY-08**: Synthetic tests cover chip, iron fade, driver draw, wedge, noise, VFR intervals, dropped frames, and cutoffs.

### DTL tracking and diagnostics

- [ ] **TRK-01**: Early DTL frames lock tee position and estimate initial launch direction.
- [ ] **TRK-02**: Long-range tracking predicts a trajectory corridor and uses gated temporal frame differences.
- [ ] **TRK-03**: Tracking preserves per-frame confidence and avoids obvious background distractors.
- [ ] **TRK-04**: DTL shots can be replayed with raw centroids and fitted trajectory overlaid.
- [ ] **TRK-05**: Diagnostics show timestamps, cutoff, RMSE, tracked duration, and solver status.
- [ ] **TRK-06**: Results display carry, apex, curve/landing information, and honest limitations.

### Companion shot path

- [ ] **COMP-01**: Companion view shows a post-shot path illustration for the latest shot when trajectory data exists.
- [ ] **COMP-02**: The illustration is rendered only on the Companion display, not the primary capture device.
- [ ] **COMP-03**: The illustration supports both Side-On and DTL data while respecting each mode’s available evidence.
- [ ] **COMP-04**: The Companion shows a clear unavailable or low-confidence state when trajectory/lateral evidence is insufficient.
- [ ] **COMP-05**: Saved-history shots with compatible trajectory data can be viewed through the Companion path illustration.

## v2 / Deferred

- [ ] **V2-01**: Add additional camera-angle plugins such as oblique rear-quarter or overhead putting modes.
- [ ] **V2-02**: Add richer live Companion visualization during an active shot.
- [ ] **V2-03**: Improve device-specific camera controls when browser APIs expose reliable support.

## Out of Scope

- Native Capacitor, Swift, or Kotlin wrappers — browser-only delivery is the project boundary.
- Direct dimple/spin-rotation detection — unavailable at the target capture rate and not required for this pass.
- Heavy new CV/ML dependencies — avoid added operational and bundle complexity unless strictly justified.
- Top-Down or steep Rear-Quarter capture modes — architecture should allow them later, but they are not part of this milestone.

## Definition of Done

- All v1 requirements are mapped to exactly one roadmap phase.
- Existing Side-On tests and behavior pass without regression.
- DTL math anchors and synthetic optimizer cases pass with documented accuracy and uncertainty behavior.
- Browser fallbacks and manual phone/range checks are documented.
- Companion-only shot-path rendering is verified for both available and insufficient-data states.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| Pending roadmap generation | — | Unmapped |
