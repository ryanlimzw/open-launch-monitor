# OpenLaunch Monitor

An experimental, camera-based face-on golf training PWA. React + strict TypeScript + Vite + Tailwind, browser video and audio, a dedicated vision worker, Canvas, IndexedDB and Vitest. Detection and shot storage stay on the recorder. Optional pairing uses PeerJS Cloud for signaling and WebRTC for encrypted data transfer, with relay support.

## Quick Start

Mount the camera level and face-on, safely outside the swing and ball path. Tap Quick Start and put one ball in the lower box, leaving more room on the target side. Check the detected position and direction. Reverse target if needed. Wait for the green Armed border. Valid shots save automatically and the monitor re-arms when it confirms a stationary ball with hands-free practice enabled. Use a contrasting surface. A circular distraction can cause a false lock. Manual setup remains available for difficult scenes.

Set the tripod view in Settings and apply the measured position for an elevated camera. Without a confirmed elevated position, detection and capture still work but estimated metrics are withheld. If hands-free practice is off, use Arm for swing.

## Companion

Select Pair companion during Quick Start. On a second device open Companion and enter the private code within two minutes. Keep both pages visible with internet access. Metrics shows the latest attempt. Camera setup requests a low-resolution preview while open. Tap the ball to focus the search or drag a box around the whole ball. Either change enables hands-free practice and restarts confirmation. Disconnect ends sharing. Pair again with a fresh code after a connection loss.

Run `node scripts/companion.mjs` after building to exercise two Chromium contexts with a synthetic camera. By default the test uses public signaling. For isolated tests set PEER_TEST_PORT to the local PeerServer port and run a loopback-only TCP TURN fixture on port 3478 with test/test credentials.

## Start

Use Node 22.12+ or 24 (tested with Node 24) and npm. In the directory containing package.json run

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. Try **Try demo → Check readiness → Arm launch monitor**. Wait for the simulated ball to leave. Review the estimates and replay, then accept the shot. Under History, select **Include demo shots**. The demo uses a synthetic media clock and is excluded from summaries by default.

```sh
npm test
npm run build
npm run preview
```

The build produces a static site in dist. Use preview for offline/PWA checks. Open once online and wait for service-worker activation. Install via the browser's install command or Safari's Share → Add to Home Screen. The dev server does not register a service worker. Data is scoped to the origin, including port. A different port, device, private window or browser profile has separate history.

For automated browser checks after building, run `node scripts/smoke.mjs` with Chromium installed at /usr/bin/chromium, or set CHROMIUM to its executable. This starts a loopback preview on port 4198 and runs Playwright with simulated media, offline reload, demo tracking, correction controls, save, export and deletion in a temporary profile. The script runs headless Chromium without its process sandbox for containers. Only use it with this trusted local build.

## Phone testing over HTTPS

An HTTP LAN address is not a secure context. Use a trusted certificate. One local option on a private development network is mkcert. Install mkcert on the development computer. Substitute the computer's actual Wi-Fi IP below. Keep all private keys outside the project.

```sh
mkcert -install
mkdir -p "$HOME/.openlaunch-tls"
mkcert -key-file "$HOME/.openlaunch-tls/key.pem" -cert-file "$HOME/.openlaunch-tls/cert.pem" 192.168.1.20 localhost 127.0.0.1
mkcert -CAROOT
export TLS_KEY="$HOME/.openlaunch-tls/key.pem"
export TLS_CERT="$HOME/.openlaunch-tls/cert.pem"
npm run build
npm run preview -- --host 192.168.1.20
```

Transfer **only rootCA.pem** from the displayed CA directory to your own test phone via a trusted channel. Never transfer rootCA-key.pem. Install that public root as a trusted CA. On iOS install the downloaded profile in Settings and enable full trust in General → About → Certificate Trust Settings. On Android use Security → Install a certificate → CA certificate (names vary). Remove the test root after testing. If local trust is restricted, use an existing trusted HTTPS static host under your control.

Connect to the same Wi-Fi and open the printed HTTPS address (usually port 4173). Allow that port through the local firewall on the private network only. Confirm no certificate warning appears. For hot reload on a trusted network use the same environment variables with `npm run dev -- --host 192.168.1.20` instead. Stop the server after testing.

## Safe setup

- Keep the phone behind and safely away from the hitting area. Use a secure tripod or mount. Confirm that no person is in the ball’s flight path. Do not use the application where a device could be struck by a club or ball.
- Place the camera facing the golfer across the target line, outside the swing and impact zones. In depth order the camera sees the ball, then the golfer. The shot must travel across the image. Never place the device downrange. Skip recording if a safe face-on position is unavailable.
- Use bright, even light, a ball, a contrasting background and an unobstructed view. Prefer landscape, rear main lens, no digital zoom. Keep as much downrange space as possible while keeping the ball resolvable. Begin with slow chips into a safe practice area.
- Choose Manual setup and grant camera access. Choose a lens and optionally enable audio. Enter lens height above ground and straight-line lens-to-ball distance, both in centimetres. Select handedness for the record and target side separately.
- Tap the centre of the stationary ball. The small circle approximates its diameter. Align ground tilt, then aim the dashed search guide along expected initial travel. Prefer a horizontal reference of known length in the same vertical launch plane next to the ball. Enter the length in centimetres and tap both endpoints. A third tap starts over. A scale outside 80–2400 pixels per metre is rejected. Keep the scene fixed after calibration. Check alignment each time, including after any zoom, camera or orientation change.
- Set search width and tolerated lost frames in diagnostics if needed. Wait for stability and ball presence. Arm only when ready. An unchanged ball keeps the monitor armed. Disarm before moving anything.
- Review detected positions and the dashed extrapolation. Replay animates coordinates over a still preview, not recorded video. In Correct trajectory, use Move to drag the nearest point, Delete to remove the nearest, Add to insert by target order with an interpolated or FPS-based timestamp, and Origin to relocate address. The slider offsets the modelled continuation angle only. Results recalculate automatically. Original observations remain in the shot. Manual points cannot satisfy the three-observation minimum.
- Accept saves locally. Discard drops the draft. Home and navigation away from capture also drop unsaved drafts. History filters by session and club. Exports follow visible filters. New session starts a group identified by its ISO start time. Settings controls wind, atmosphere and roll. Metric uses m/s and metres, imperial mph and yards. Stored and exported numerical data use SI, degrees, milliseconds for media timestamps and centimetres for calibration inputs.
- Delete all local data clears saved shots, calibration and settings. The offline application files contain no personal data. Browser permissions and files you exported are separate. Browser storage may be evicted. Export your history before clearing site data.

## Pipeline and limitations

See [Engineering notes](ENGINEERING.md) for algorithms, units, validation and roadmap. Treat every numeric launch value as an estimate and every flight result as a simulation. The score is a tracking heuristic, not a probability or accuracy guarantee.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| No prompt or camera unavailable | Check HTTPS or localhost, site permissions, OS restrictions, connected lens and competing apps. Retry in current Safari or Chrome outside embedded webviews. |
| iOS stops capture | Return to foreground and restart setup. Keep the screen awake. Audio requires a separate tap and can be omitted. |
| Cannot continue calibration | Check straight-line distance exceeds height. Retap the ball centre or use a horizontal marker. Eliminate glare and large bright patches. |
| Searching but no ball | Check focus and contrast. In Diagnostics, inspect detector time and use Local photo check to inspect an exact image on your device. Camera stability is not a gate. |
| No detected shot | Try a slower chip, higher contrast and brighter light. Inspect actual frame rate and skipped frames. A motionless ball after a practice swing should not trigger a shot. |
| Insufficient visual data | The detector lost the ball or rejected timing, blur or geometry. Recalibrate. A fast drive may leave the entire view between frames. |
| Direction or dispersion missing | Depth was unresolved. Shots without lateral evidence do not populate the top view. |
| No history | Check origin and demo filter. Private mode and storage quotas can prevent persistence. |
| Cannot install | Use a production build on a trusted secure origin. Verify service-worker support and reload after initial activation. |

## Hands-free practice

Quick Start enables hands-free practice by default. Mount the phone on a tripod. Initial acquisition shows a candidate immediately; one successful local appearance match confirms it, without a camera stability timer. The worker follows it while searching and Armed. Slow pre-swing repositioning updates the address automatically. Valid shots are saved locally; insufficient trajectories return to search. Replace the ball anywhere fully in view. Use Stop hands-free practice for manual review.


## Monitor dashboard and guidance

Manual setup opens the illustrated guide. Reopen it from Settings if you selected Don't show again. All ball colours are eligible. The detector uses shape, apparent size and local contrast. The distance prompt uses the entered distance and relative image size. It cannot certify a safe location. The 1.3–2 m example only applies where safely clear of the entire swing and ball path.

Before arming you can type a player name, select a club manually, or tap Scan club on a live camera. Hold only the clean upright marking in the box. Two matching on-device Tesseract.js reads with confidence at least 65 select a club. Plain digits 2–9 are interpreted as irons, 44–64 as wedge lofts. Supported labels include 3W, 5W, 7W, D, 1W, DRIVER, PW, GW, SW and LW. Check the selection before hitting. The scanner is opt-in and does not infer a club from its shape. End hands-free practice before scanning a new club. The OCR worker, WebAssembly and English model are copied locally at dev/build time and cached for offline use.

Green means armed. Optional sound requires browser audio permission or interaction. Automatic lighting requires a track advertising torch support and is on by default in hands-free practice while the ball is absent. Use visual guidance if the phone does not support these cues. Disable flash guidance if it causes exposure changes.

Tap a metric to feature it. The selection is saved locally. Total distance adds modelled carry and the estimated roll proxy. Pre-impact clubhead motion is estimated from at least three consistent compact moving regions approaching the mark in the calibrated plane. At least 45 processed fps and an unedited valid launch are required for display. Smash factor divides estimated ball speed by estimated club speed. Both are withheld for implausible ratios. Club identification does not supply speed. Blur, large gaps, shadows and overlapping hands or shaft can bias or invalidate these estimates. Spin remains unavailable. In History, select a player and session and expand Club gapping to compare mean modelled carry for visible shots by club.

### Acquisition and tracking architecture

Quick Start uses `src/vision/ballTracker.ts`. It downsamples the selected search box to at most 384 pixels on the longest side for acquisition (or the full frame when explicitly selected). Gradient-directed circle proposals are checked for radial edge alignment, tolerating shading and markings without a ball-colour filter. The first candidate is displayed immediately. No tapping or minimum camera distance is required; the whole ball must be visible and sufficiently resolved. Very small balls may disappear at the reduced acquisition resolution.

Once acquired, a 10×10 RGB appearance template covering the ball and its outline is matched in a bounded local region on each processed frame. Per-channel mean subtraction tolerates uniform lighting shifts. A second successful observation confirms presence; Quick Start has no elapsed-time confirmation or camera-stability gate. The tracker predicts location using actual media timestamps, checks a small scale range and avoids repeated global reclassification. This preserves shading/printed-mark evidence instead of demanding a uniform bright centre. A confirmed apparent size is retained when searching after disappearance to avoid switching from the ball to a small keyboard key or screw; restart setup if the camera distance changes substantially.

Failed local matches clear presence immediately. A bounded 180 ms rescue interval allows brief occlusion, then full-frame acquisition resumes with a 120 ms search interval while absent. These are scheduling budgets, not guaranteed device latency. Photo checks always use a fresh tracker. Shape and appearance cannot establish semantic ball identity in every cluttered scene; circular distractors remain possible. No local or network-trained object recognition model is included.

Fast launch departures hand over to the existing full-resolution motion candidates, temporal trajectory graph and timestamp-based measurement pipeline. Camera movement is not a software gate; tripod placement is required for the assumed geometry. Plausible visual trajectories are still required for numeric results. Speed and launch angles are calibrated estimates, flight is modelled, and spin is unavailable.

The preview displays cumulative processed frames/scans plus detector mode, measured detector milliseconds and global-search/local-update counts. In Developer diagnostics, Local photo check accepts a photo on your device and runs that single image through the same worker. It marks a candidate and reports processing time; a still image does not validate tracking, accuracy or launch metrics. Photos stay local. The attached chat images were not available as original pixel files in the implementation workspace; no claim is made that those exact files have passed detection.


Pre-swing ball tracking keeps a two-second trail of observed candidate centres, shown in amber. It operates while searching and Armed. A slowly displaced ball disarms the monitor, updates the address calibration and background, and automatically re-arms after candidate confirmation. Target direction is retained when the address changes. This does not impose a camera-steadiness gate or require a tap.

Repositioning is a heuristic based on actual frame timestamps: average motion over a recent window must be at most 8 visible ball diameters/second, the latest step at most 12 diameters/second, and displacement must exceed centre jitter. These image-space thresholds are in `src/tracking/address.ts`; they are not measured ball-speed values. Faster departures continue to launch tracking. Long gaps and time reversals cannot establish a repositioning path. Trail gaps and large jumps are drawn dashed; no hidden motion is reconstructed. Sudden hand movement, very slow chips, similar circular objects and occlusion can still be ambiguous. These cases need real-device video validation.


Development timing sample (desktop Node, generated 1280×720 frame, capture/rendering excluded): one reduced-image acquisition took about 32 ms; 30 warmed local updates had median 1.8 ms and 95th percentile 4.3 ms. This is not a phone performance guarantee or a camera-accuracy result. Use the on-device detector timing for your environment. The processing budget is bounded primarily by reduced acquisition size and local search/template dimensions, configured in `BALL_TRACKER`.

### Elevated tripod mode and readiness audio

Quick Start now defaults to High tripod / looking down. Enter the lens height above the hitting surface and the **horizontal floor distance** from below the lens to the ball, then Apply tripod position for estimated metrics. These dimensions are stored locally. The first detected ball supplies the image reference automatically; no ball tap is required. Aim the rear camera at the ball near the image centre, in landscape and across the target line. No validated mounting distance or accuracy is claimed. Keep the mount clear of the swing and ball path.

The elevated model assumes the ball moves in the target's vertical plane, camera roll is level, the camera is aimed at the initial ball, and lens distortion is negligible. With lens-to-ball-centre height H and horizontal distance D, R = sqrt(H²+D²), sin(theta)=H/R and cos(theta)=D/R. Scale s is obtained from the detected initial diameter and assumed 42.67 mm ball. For image displacement v upwards in metres at the address scale, elevation Z = v / [cos(theta) + v*sin(theta)/R]; target displacement X = (u/s)*[1-Z*sin(theta)/R]. The original image reference remains fixed when the address position changes, so pre-swing relocation does not silently re-aim the camera model. Calibration is stored with each shot. Cross-plane motion remains unresolved: horizontal launch direction is unavailable. At downward angles of 65° or more, launch and flight metrics are withheld; this is a conservative software guard, not a validated accuracy boundary. Ball detection and tracking remain available. A different camera angle still requires applying the mount geometry again.

Readiness cues are synthesised locally using Web Audio: one short 620 Hz tone means ball detected; two rising 880/1175 Hz tones mean Armed and ready to swing. A browser audio unlock is attempted from Start setup/Quick Start; use Enable / test sound if needed, and turn up media volume. Sounds can be muted. Repeated tracking frames and brief presence flicker do not beep continuously. The automatic ready cue is emitted only after the monitor is armed to capture a tracked ball. Metric calibration is separate: an incomplete elevated setup withholds numerical launch and flight estimates, but does not prevent capture. Enable / test sound deliberately plays the double tone as a sound check. Automated checks cover cue transitions, note scheduling and ideal-camera projection maths; actual phone audio and elevated-camera accuracy still require device testing.

### Settings tab

The labelled Settings tab centralises separate ball-detection and ready-tone switches, app sound volume, sound tests, torch Off / Automatic / Always on, high/low tripod geometry, hands-free defaults, units, diagnostics, photo detection checks, modelled flight conditions and complete local-data deletion. Sound/light/diagnostics/practice preferences are stored in IndexedDB as `monitorPreferences`; tripod geometry remains in `mount`. Invalid stored values fall back to defaults. Rapid saves are queued and superseded values are coalesced. App volume is separate from the phone's media volume; 0% mutes both cues.

Opening Settings pauses frame processing and disarms an Armed monitor while retaining the camera stream. Return using Monitor or Back to monitor to resume. Settings is unavailable during flight tracking or pending result review; finish that shot first. Torch and automatic cue output are inactive while Settings is open. Manual sound tests deliberately play the selected cue and do not indicate readiness. The photo checker uses its own local worker and can run without opening a camera.

Position fields are drafts until Apply tripod position. Applying saves dimensions and resets the live launch-plane reference; the ball reference is captured automatically. Resume does not require another camera permission prompt when the existing stream is still live. Unsupported torch hardware is reported, and a light-control failure does not stop camera processing. Always on applies throughout active monitoring; Automatic is restricted to searching/address stages and turns off during launch tracking.


### Capture readiness and fresh sessions

Ball confirmation now controls capture arming independently of the camera-height calibration. Hands-free off still requires the explicit Arm button. Elevated geometry and its automatic reference remain mandatory for estimated metrics; capturing a trajectory does not supply missing calibration or guarantee numeric results. The screen identifies capture-only readiness.

Returning from Settings replaces the processing worker and capture schedulers, clears status/counters, reacquires the current ball, and uses the retained live camera stream. Old worker replies are ignored by worker identity as well as revision. A watchdog falls back from stalled requestVideoFrameCallback to requestAnimationFrame while continuing to use video timestamps and, where available, decoded-frame counts to avoid counting repeated images. Two seconds without an advancing media timestamp triggers one processing restart and a visible stall message. It does not invent a fresh frame or increase counters to simulate activity. A manual Restart frame processing control remains available if recovery fails.

Regression coverage now includes the real React useMonitor hook with mocked device APIs: detection-to-arm without metric calibration, Settings return with a new worker/capture scheduler, reset diagnostics, and rejection of old worker replies. Separate capture tests cover callback-stall fallback, timestamp deduplication and cancellation. These tests establish application lifecycle behavior; they do not validate physical phone camera accuracy.

### Low-angle arming handoff

Accepting an automatically detected address now sends an `address` update rather than resetting the detector. The appearance tracker, background reference and confirmed presence survive the handoff. Hands-free auto-arming depends on the ready phase, a currently confirmed ball and the enabled practice setting; it no longer depends on a separate waiting flag. A repositioned armed ball still gets a fresh waiting-frame baseline before re-arming.

Arm commands include a revision and return an explicit worker acknowledgement. The UI remains pending until accepted (or until a frame reports the actual armed state); it does not announce readiness merely because an arm request was posted. Rejected requests return to ball confirmation. The processor implementation is shared by the production worker and lifecycle tests, including a low-side fixture that reaches worker-acknowledged Armed with no redundant detector setup. Live diagnostics expose hands-free on/off and pending/acknowledged arming.


### Drawn ball search box

On the live Monitor, choose Draw search box and drag diagonally on the preview. Either drag direction is supported. Release to apply; tiny drags are rejected and Cancel drawing keeps the previous box. A smaller central box is supplied by default. Default box and Search full frame are available. The normalized box is stored in `monitorPreferences` and included in each shot's calibration. It scales with capture dimensions and CSS preview resizing. The whole ball and some surrounding margin must fit inside the box. Applying a box enables hands-free automatic arming, clears the previous image reference, and reacquires automatically. No per-shot tapping is required.

Initial acquisition crops to the box before downsampling. Candidate coordinates and diameters are mapped back into original frame pixels. Local appearance tracking is constrained to that same region; a stronger circular object outside it cannot be selected. Flight candidates after impact continue to use the full camera frame, so the launch can leave the search box. The search overlay is hidden during flight/review.

The ball's own position is now checked for movement separately from camera stability. Drift beyond max(3 px, 12% of apparent ball diameter) removes ready-to-arm; two quiet, timestamped observations restore it. Worker arm commands are refused while this movement flag is set. The green ready border and ready sound are withdrawn on observed ball movement. The rolling impact detector remains active briefly to distinguish a genuine departure from repositioning; confirmed slow repositioning returns to searching before re-arming. This is not a camera-steadiness gate. Motion thresholds are heuristics, not physical accuracy claims.

Regression tests cover cropped acquisition with a brighter distractor outside the box, full-image coordinate recovery, normalized resizing, reverse-direction pointer drawing, and worker refusal/acceptance as the ball moves then settles.


### Stable readiness while tracking

The coarse local appearance search uses approximately 10% of ball diameter as its sampling step. Motion tolerance is now at least that localization uncertainty (max 3 px or 12% diameter), rather than the previous smaller 6% threshold. Coarse-to-fine refinement and a small appearance-score hysteresis prefer the unchanged address when a different match is not meaningfully better. Single grid-step jitter is not interpreted as physical ball movement. The rolling visual departure detector still handles genuine launches independently of this pre-swing readiness tolerance.

Once armed, local appearance tracking continues, but full circle acquisition does not restart inside the armed state. If the locked ball is lost, the detector checks departure/repositioning, returns to searching and only then reacquires. Brief local-match loss does not require relearning an otherwise retained template. Readiness is still withdrawn for a lost or meaningfully moved ball; no frozen presence is fabricated.

Ready tones now play immediately upon the accepted ready transition. A delayed React effect previously could consume a cue and cancel its timer during a subsequent state change. That timer has been removed. Muting, pausing, a locked AudioContext or club scanning resets the cue gate so a later valid enable/return can announce readiness. The preview displays ready-sound disabled, app-volume muted or browser-audio-locked status explicitly.

Tests include coarse localization jitter that formerly tripped the movement gate, stationary-ball worker readiness under texture noise without reacquisition, and immediate cue playback that cannot be cancelled by a following render. Hardware camera/audio behavior still needs device testing.
