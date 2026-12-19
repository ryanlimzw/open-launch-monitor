# Phase 3: Portrait DTL Calibration - Context

**Gathered:** 2026-12-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver automatic Portrait DTL calibration. The user selects Portrait DTL mode, mounts the phone in portrait 9:16 on a tripod behind the ball, and the app builds a camera profile from the detected ball, the phone's motion sensors (IMU), the phone heading, a fixed nominal lens profile, and a saved lens height. It shows a target-line trust overlay, and it warns about ball-size mismatch and tilt/drift. Side-On calibration and Side-On behavior stay unchanged.

</domain>

<decisions>
## Implementation Decisions

### Calibration method
- **D-01:** DTL calibration is automatic only. There are no manual correction controls. If the ball is not detected, calibration stops and asks the user to reposition and retry. — **Reversibility:** reversible
- **D-02:** Use the detected ball position as the scene origin, not a tee point. The ball may sit on a tee, on a mat, or on grass. — **Reversibility:** reversible
- **D-03:** Scale comes from the detected ball pixel diameter divided by the ball diameter, 42.67 mm (0.04267 m). No tape measure is required. — **Reversibility:** reversible
- **D-04:** Target line and yaw come from the phone heading. Pitch and roll are the phone's tilt: pitch is tilt from level, roll is sideways tilt. — **Reversibility:** reversible
- **D-05:** The user enters lens height above the hitting surface in centimetres. Save it as a preference and let the user edit it. Show guidance on how to measure it: measure straight up from the hitting surface to the centre of the lens. — **Reversibility:** reversible

### FOV and lens profile
- **D-06:** DTL uses the main 1x rear lens only. No lens picker. — **Reversibility:** reversible
- **D-07:** Use a fixed nominal Portrait 9:16 focal-length profile for the 1x lens. No user FOV adjustment and no focal-length recovery from a homography. This matches CAL-05: degenerate pure-DTL homography cases use the nominal profile. — **Reversibility:** reversible

### Leveling and IMU
- **D-08:** Setup guidance requires the phone to be portrait 9:16, upright, and level on a tripod/ground behind the ball. Live IMU pitch/roll is still applied to the camera profile, so small tilts are not lost. — **Reversibility:** reversible
- **D-09:** IMU drift is handled by live re-apply: the camera profile uses the current IMU pitch/roll rather than freezing the pose saved at calibration. — **Reversibility:** reversible
- **D-10:** If the IMU is unavailable or permission is denied, assume pitch = 0 and roll = 0, and show a warning that leveling is unverified. Manual pitch/roll entry is not required. — **Reversibility:** reversible

### Trust overlay and warnings
- **D-11:** The DTL preview overlay shows the target line, the ball origin marker, the confirmed reference points, and a short status badge (trusted / check / warning) with its reason. — **Reversibility:** reversible
- **D-12:** Calibration warnings warn only. They do not block capture or estimates. If no ball is found, calibration does not complete (see D-01); otherwise calibration completes with the nominal profile and warnings. — **Reversibility:** reversible
- **D-13:** Ball-size sanity check compares the measured ball size in the frame with the expected 42.67 mm ball scale and warns on a significant mismatch (CAL-06). — **Reversibility:** reversible
- **D-14:** Tilt that moves the phone off level during use is warned and re-applied live (CAL-07). No IMU produces the assumed-level warning from D-10. — **Reversibility:** reversible
- **D-15:** DTL setup guidance includes a phone-to-ball distance guide. The static guidance recommends about 2.5-3.5 m behind the ball, with the ball near the centre of the preview. During calibration, a live hint uses the detected ball pixel size with the fixed nominal profile (diameter_px = focalLength * 0.04267 / distance_m) to tell the user to move closer or farther. The minimum distance also derives from the saved lens height so the ball stays in the frame (about 1.33 x lens height for a level phone; at 150 cm lens height about 2 m). The user does not enter distance; distance stays derived from ball pixel size. This is guidance only and never blocks (see D-12). — **Reversibility:** reversible

### Claude's Discretion
- Where the DTL calibration step lives in the capture flow and its component structure.
- Exact warning thresholds for ball-size mismatch and tilt/drift, and how heading is smoothed or mapped to yaw.
- Device orientation API details and how permission is requested.
- Exact guidance copy and any illustration for portrait framing, behind-ball placement, lens choice, and safe range setup, and the exact target pixel-size range for the distance hint.
- Fallback wording when heading/compass data is noisy.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope and requirements
- `.planning/PROJECT.md` — project context and core value
- `.planning/REQUIREMENTS.md` — CAL-01 through CAL-07
- `.planning/ROADMAP.md` — Phase 3 goal and success criteria

### Existing calibration and camera code
- `src/types.ts` — `Calibration` and `DTLCamera` shapes
- `src/physics/dtlProjection.ts` — DTL camera convention (center, yaw, pitch, roll, focalLength, distortion, ball diameter)
- `src/calibration/mount.ts` — existing Side-On mount geometry and calibration gating
- `src/calibration/projection.ts` — existing Side-On calibration validity and projection
- `src/settings/preferences.ts` — persisted preference shape and validation
- `src/camera/useMonitor.ts` — monitor stages and calibration lifecycle
- `src/camera/mode.ts` — camera mode enum and normalization
- `src/components/TripodSetup.tsx` — existing tripod/calibration UI pattern
- `src/components/Guidance.tsx` — preview overlay and guidance pattern
- `src/components/Overlay.tsx` — overlay drawing pattern
- `ENGINEERING.md` — data flow and calibration assumptions

### Planning artifacts
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/CONVENTIONS.md`
- `.planning/codebase/STACK.md`
- `.planning/codebase/TESTING.md`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `Calibration` in `src/types.ts` and `DTLCamera` in `src/types.ts`: add DTL calibration fields alongside them without breaking Side-On.
- `src/calibration/mount.ts` and `src/calibration/projection.ts`: existing calibration validation and projection patterns.
- `src/settings/preferences.ts`: add saved lens height there, following existing validation and defaults.
- `TripodSetup.tsx` and `Guidance.tsx`: existing setup and preview overlay components to follow.

### Established Patterns
- Pure geometry/calibration functions in `src/calibration/`.
- Persisted preferences validated in `readPreferences`.
- Warnings are surfaced through the existing monitor warning path and shot `warnings` array.
- Camera mode is already a persisted preference (`cameraMode`).

### Integration Points
- `useMonitor.ts` calibration stages and stage reset.
- `Overlay.tsx`/`Guidance.tsx` for the trust overlay.
- `DTLCamera` input to `src/physics/dtlProjection.ts` and the DTL solver.
- `Shot` persistence keeps calibration and warnings.

</code_context>

<specifics>
## Specific Ideas

- The user clarified that a tee may not be used. The origin must be the ball wherever it rests (tee, mat, or grass).
- The phone is expected to sit upright and level on a tripod or on the ground, but pitch/roll still come live from the IMU.
- For FOV, the user said "just a 9:16 works". 9:16 is the frame shape; focal length still comes from the fixed nominal profile.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 3-Portrait DTL Calibration*
*Context gathered: 2026-12-18*
