# Concerns

**Analysis Date:** 2026-12-18

## Accuracy and assumptions

- Launch and flight values are estimates derived from image tracking and a model, not measured instrumentation.
- `src/calibration/projection.ts` depends on camera placement, level roll, target-plane, and lens-distortion assumptions.
- Spin is unavailable and cross-plane motion may be unresolved in elevated mode.
- Circular distractors, glare, shadows, occlusion, blur, and fast departures can produce missing or incorrect observations.

## Runtime variability

- Camera frame rate, browser scheduling, worker latency, and mobile thermal performance vary widely.
- The documented detector timings are desktop samples and are not phone guarantees.
- Safari/iOS foreground behavior and audio unlock requirements require repeated real-device validation.
- Browser storage can be evicted, so export remains important for user history.

## Integration fragility

- Companion mode depends on PeerJS Cloud signaling and network reachability; connection loss ends sharing.
- OCR depends on generated local WebAssembly/model assets and build preparation.
- Secure-context requirements can make LAN testing fail without trusted HTTPS certificates.

## Maintainability

- `src/App.tsx` is a large orchestration surface and is a likely hotspot for state coupling.
- The worker, camera lifecycle, and UI lifecycle must remain synchronized; failures can appear as stalled processing or stale drafts.
- Threshold-heavy detector and tracking code needs fixture-rich regression tests when changed.
- There is no visible CI configuration in the repository listing, so local verification discipline is important.

## Safety and product risk

- The application cannot certify that a camera location is physically safe; the user must control placement.
- Automatic arming and hands-free practice increase the importance of conservative movement and readiness behavior.
- Any change to launch detection, calibration, or companion sharing should be validated on real devices before release.
