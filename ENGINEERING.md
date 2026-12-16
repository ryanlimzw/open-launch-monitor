# Engineering notes

## Data flow

App coordinates the screens. useMonitor owns capture lifetimes. Camera, synthetic input and the worker share Frame, a source identifier, intrinsic processing dimensions, media time in ms, RGBA and the approximate timestamp of the most recent audio transient. A worker receives setup, arm and frame messages, and emits Status. The main thread stores candidate tracks and renders overlays using the same processing dimensions. Pointer offsets scale from the displayed canvas rectangle back to that coordinate system. The video fills a rectangle sized to the entire image. A dimension change resets calibration. Capture stops on active-page interruption. Recheck alignment after any physical movement.

The camera requests rear facing, ideal 1280 × 720 at 60 fps with lower-resolution retries on the same lens, and continuous focus when advertised. These are requests. Diagnostics reports track settings, processing dimensions, processed media rate and skipped frames. The processing image is capped at 1280 on the longer axis. requestVideoFrameCallback mediaTime (or video.currentTime on animation frames) determines elapsed time. Only one worker frame is in flight. Busy and duplicate frames are skipped. The fallback can have coarser timestamps and incomplete dropped-frame statistics. Microphone peaks are compared with a moving baseline. Performance-clock offsets approximate media timing. A peak within 130 ms contributes a small bonus only.

The synthetic source produces RGBA scenes with highlights, a club-like distractor and a white disk. It shares the detector, graph, measurement and flight pipeline. Its fixed synthetic clock does not describe the device frame rate. Try both target directions, practice swing, stationary, blur, noise and occlusion.

## Tracking

The worker retains up to 14 greyscale frames and computes light, frame changes, noise and effective cadence. Twelve quiet frames are required to arm. A moving-average background freezes at arming. Address change must cover a significant fraction of the inner disk and the white ball must disappear across successive frames. A return to the original address appearance rejects the event. A prolonged occlusion can still resemble departure.

Inside the widening search cone, positive changes exceeding a noise-dependent threshold and a brightness floor pass through a 3 × 3 majority filter for speck removal and pinhole filling. Connected components are filtered by size and projected motion. The best eight per frame compete using motion, brightness, local contrast, shape, diameter and a coarse exclusion zone above address. This geometric mask does not segment a person.

Dynamic programming accumulates path scores using elapsed time, forward displacement, target alignment, previous velocity prediction, size consistency and gap costs. Reversals and implausible velocities are excluded. Tracking ends after the configured gap (default three), 26 frames or 650 ms. Independent constant-velocity Kalman updates predict and refine each image axis with actual time steps. Raw observations are preserved. The solid line depicts detected segments, dashed portions denote gaps, edits and continuation. A sampled end frame exists in memory only. Saved replay uses the point track on a plain background.

## Estimation

The origin is the marked ball. Scalar image scale S in px/m comes from reference pixels divided by reference metres or stationary ball diameter divided by 0.04267 m. After removing roll, x points downrange and v up, both converted to local metres by S. Assume a pinhole camera aimed approximately at address with negligible lens distortion, the optical axis normal to the target line in plan, flat ground, lens height H, slant distance D and pitch with sin(p) = H/D. The model neglects ball-centre height relative to D. For motion confined to the vertical launch plane:

    height = v / (cos(p) + v sin(p) / D)
    forward = x (1 - height sin(p) / D)

Median pairwise displacement divided by elapsed time over the first ten smoothed points estimates each projected velocity. Fit residuals use unsmoothed observations. A short track assumes near-constant velocity, so gravity and drag already introduce error. Angle is atan2(up, horizontal speed). Direction is atan2(right, forward). Positive offline is target-relative right. Camera geometry, rolling shutter, motion blur, poor scale and uneven timestamps can substantially bias results.

An experimental depth branch requires at least six well-resolved detections, minimum diameter 24 px, a five-pixel size change, low blur, consistent fits and meaningful depth displacement. It uses D times (address diameter / current diameter − 1) as the change in axial range, then removes pitch. The apparent size of a segmented blob is a weak proxy for range. Even accepted depth is uncertain. Without it, speed and elevation are in-plane estimates and direction and offline are null. No direction is inferred from handedness. A projected flight is conditional on in-plane launch. No spin is recovered.

Confidence combines observation count, residual, temporal coverage, scale source, frame rate, blur, scene change, blob quality and optional audio agreement. Fewer than three original observations, non-increasing time, unreliable fits, excessive blur or movement, very low processed rate, implausible velocity, or score below 65 suppress launch estimates. The thresholds are engineering defaults without field validation. Demo numbers are generated from pixels, never a camera benchmark.

## Flight

Axes are downrange, up and right. RK4 advances position and velocity in 0.005 s steps with a 30 s bound. Gravity is 9.80665 m/s². Ball mass is 0.04593 kg, radius 0.021335 m, fixed drag coefficient 0.28. With air-relative velocity u, acceleration due to drag is −ρ Cd πr² |u|u / (2m). Density is the configured sea-level value in kg/m³ times exp(−elevation/8500 m). Wind is in m/s. No lift or Magnus term is applied. Spin is always null. A future validated spin vector would enter the force calculation alongside relative velocity.

Landing is interpolated at the first return to launch height. Carry is forward travel, apex is maximum height and flight time is in seconds. Offline requires direction. The optional roll proxy assumes a fraction (firmness from zero to one) of forward landing speed survives, followed by frictional deceleration of 0.65 g. It does not affect carry. The side view exaggerates height and the dispersion view expands lateral scale. These are simplified simulations, particularly unreliable for real shots with substantial lift or curvature.

## Validation and roadmap

1. Current MVP covers the face-on training workflow. Vitest checks timestamp, geometry, filtering, scoring, gaps, tracking, rejection, simulation, conversions, storage and export. The browser smoke script checks production packaging and offline operation with simulated inputs.
2. Field validation needs real phones, Safari and Android Chrome, both orientations, permission denial, interruption, different lighting, bright distractors, stationary practice swings and multiple shot speeds. Compare paired outcomes against independent references, including rejection rate, false positives and error distributions. No physical accuracy validation is included.
3. Improve high-speed capture, blur modelling and camera-motion compensation based on device profiling. Evaluate local OpenCV.js only against specific bottlenecks.
4. Retain per-camera Frame streams, intrinsic calibration and synchronized media clocks. Pair observations by corrected time, then triangulate using calibrated extrinsics and gate by reprojection residual. The current Shot stores a single camera and calibration.
5. Add validated spin observations, aerodynamic lift and device-specific calibration only after independent tests.
