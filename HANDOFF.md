# OpenLaunch Monitor • engineering handoff

Continue from [ryanlimzw/open-launch-monitor](https://github.com/ryanlimzw/open-launch-monitor), baseline `1cf98b5`. The [private live app](https://openlaunch-monitor.coppercat4098.chatgpt.site) is a separate Sites deployment. A GitHub push alone does not update it.

**First deliverable:** freeze the last frame before estimated impact and the first two frames after it for analysis. Keep the camera running. The user confirmed 60 FPS on their phone. At 150 mph the ball moves about 1.12 m per frame, so either post-impact image may already be empty. The physics improvements below are a separate proposed follow-up.

## Start here

Use Node 24. Run `npm ci`, `npm test`, `npm run build` and `npm run dev`. The last app build passed 37 Vitest tests. Read README.md and ENGINEERING.md. Test the production PWA with `npm run preview` and a trusted HTTPS origin on a phone. Browser smoke checks are in scripts/smoke.mjs. Record what you actually tested.

The phone faces the golfer across the target line, outside the swing path. The ball passes left or right across the screen. Preserve colour-independent Quick Start, automatic ball lock, manual calibration, visual departure confirmation, practice swing rejection, manual correction and two-second hands-free re-arming. Maintain offline operation and local-only processing. No telemetry or media uploads.

## 1 • Audio-triggered impact review

- Trace src/camera/capture.ts, src/camera/useMonitor.ts and src/vision/detector.ts first. Current audio polling supplies a peak age and the detector awards a timing bonus within 130 ms. Its 14-frame greyscale buffer covers roughly 217 ms at 60 FPS. Frames may be dropped while the worker is busy. Quick Start needs an optional microphone control with a user gesture. Preserve video-only operation if permission is denied or audio is unsupported.
- Use an AudioWorklet with the actual sample rate, adaptive transient onset detection and duplicate suppression. Keep a short waveform envelope. Map sample times and video media timestamps to a common monotonic clock. Track drift, dropped frames and timing uncertainty. Compensate for known microphone distance using distance in metres divided by 343 m/s. Quick Start has no measured distance. Never substitute its zero placeholder as a known distance. Treat unknown hardware latency as uncertainty.
- Maintain a bounded in-memory ring before worker backpressure drops frames. Target 500 ms before and 150 ms after the event. Use compact review images and retain coordinate transforms to processing pixels. At 720p, 39 RGBA frames alone cost about 137 MiB. Release old buffers and cancel stale captures on reset, camera change, rotation or interruption. Preserve frameCycle revision checks.
- Trigger a provisional snapshot on onset. Use actual timestamps to choose the last distinct frame strictly before estimated impact and the first two strictly after. At 100, 116, 133 and 151 ms with impact at 121 ms, select 116, 133 and 151. Flag missing frames, long gaps and ambiguous ordering. Never duplicate a frame to fill a slot. Require visual ball departure and a plausible outward track to accept a shot. Reject claps, echoes and practice swings.
- Show a waveform with the impact marker and three labelled, zoomable stills with relative timestamps, detection overlays and editable centres. Preserve original observations. Keep the latest review accessible during hands-free practice without blocking re-arm. Keep images and audio out of IndexedDB and exports. Clear on discard, session exit or local data deletion.
- Keep the existing three-observation gate for numerical launch estimates. The three review images include only two post-impact frames. Use the wider track for the fit. Do not silently relax the threshold or infer speed from loudness. Show “Insufficient visual data” when necessary.

**Acceptance:** add deterministic tests for known onset offsets, 44.1/48 kHz, variable 30/60 FPS, dropped frames, denial, false triggers, repeated shots and reset during capture. Exercise the same selection code in demo mode. Verify bounded memory, continuous preview, preserved 60 FPS preference and correct ordering on a physical phone when possible. Report limitations. No accuracy claims without reference measurements.

## 2 • Optional flight-model follow-up

Existing src/physics/flight.ts uses fixed-step RK4, gravity, constant drag, wind and density. Compare against [OpenFlight ballistics](https://github.com/open-flight/openflight/blob/main/src/openflight/ballistics.py) and [club profiles](https://github.com/open-flight/openflight/blob/main/src/openflight/clubs/physics.py). OpenFlight uses radar and is AGPL-3.0-or-later. Independently implement published equations with cited sources or evaluate licensing obligations before reusing code.

Keep the no-spin baseline. Add an explicitly labelled club-assumption mode for variable drag, Magnus lift, spin decay, landing angle and rollout. Keep observed spin unavailable. Show which results depend on assumptions and preserve them in history and exports. Do not infer lateral direction from a face-on projection. Test vacuum and zero-spin baselines, timestep convergence, wind and lift direction. Compare against paired reference shots before claiming improved accuracy.

## Other known issue

Club OCR requires Scan club in live Ready mode. Quick Start can bypass it and leave Driver selected. Automatic club switching is pending. Avoid silently treating a default club as verified input for modelled spin. Net-impact time of flight is exploratory only. The user's practice environment and net geometry are unknown.
