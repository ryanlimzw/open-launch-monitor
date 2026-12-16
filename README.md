# OpenLaunch Monitor

An experimental, local-only face-on golf training PWA. React + strict TypeScript + Vite + Tailwind, browser video and audio, a dedicated vision worker, Canvas, IndexedDB and Vitest. No server-side processing or external runtime services.

## Quick Start

Mount the camera level and face-on, safely outside the swing and ball path. Tap Quick Start and put one ball in the lower box, leaving more room on the target side. Check the detected position and direction. Reverse target if needed. Wait for the green Armed border. Valid shots save automatically and the monitor re-arms after two stationary seconds at the mark. Use a contrasting surface. A circular distraction can cause a false lock. Manual setup remains available for difficult scenes.

Scale comes from the apparent diameter of a standard ball. Quick mode omits perspective correction, assumes a level camera, caps the confidence score at 80 and withholds lateral direction. Use manual calibration for a tilted camera.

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
| Never stable or always dark | Secure the mount, add light, remove moving backgrounds and check exposure. Confirm the ball is in the ring. |
| No detected shot | Try a slower chip, higher contrast and brighter light. Inspect actual frame rate and skipped frames. A motionless ball after a practice swing should not trigger a shot. |
| Insufficient visual data | The detector lost the ball or rejected timing, blur or geometry. Recalibrate. A fast drive may leave the entire view between frames. |
| Direction or dispersion missing | Depth was unresolved. Shots without lateral evidence do not populate the top view. |
| No history | Check origin and demo filter. Private mode and storage quotas can prevent persistence. |
| Cannot install | Use a production build on a trusted secure origin. Verify service-worker support and reload after initial activation. |

## Hands-free practice

On the pre-shot check screen, enable **Hands-free practice** and arm once. After each shot the app automatically saves valid results and skips attempts with insufficient visual data. The previous result remains visible. Replace the ball at the original mark. The monitor waits for a stable view and two continuous seconds of a stationary, resolved ball before arming again. Movement, losing the ball or a video gap over 250 ms restarts the timer. A practice swing with the ball still in place leaves the monitor armed. Use **Stop hands-free practice** before moving the camera or changing setup. Leave this option off for manual review and correction before saving.

## Monitor dashboard and guidance

Manual setup opens the illustrated guide. Reopen it from Settings if you selected Don't show again. All ball colours are eligible. The detector uses shape, apparent size and local contrast. The distance prompt uses the entered distance and relative image size. It cannot certify a safe location. The 1.3–2 m example only applies where safely clear of the entire swing and ball path.

Before arming you can type a player name, select a club manually, or tap Scan club on a live camera. Hold only the clean upright marking in the box. Two matching on-device Tesseract.js reads with confidence at least 65 select a club. Plain digits 2–9 are interpreted as irons, 44–64 as wedge lofts. Supported labels include 3W, 5W, 7W, D, 1W, DRIVER, PW, GW, SW and LW. Check the selection before hitting. The scanner is opt-in and does not infer a club from its shape. End hands-free practice before scanning a new club. The OCR worker, WebAssembly and English model are copied locally at dev/build time and cached for offline use.

Green means armed. Optional sound requires browser audio permission or interaction. Flash guidance requires a track advertising torch support and is off by default. Use visual guidance if the phone does not support these cues. Disable flash guidance if it causes exposure changes.

Tap a metric to feature it. The selection is saved locally. Total distance adds modelled carry and the estimated roll proxy. Pre-impact clubhead motion is estimated from at least three consistent compact moving regions approaching the mark in the calibrated plane. At least 45 processed fps and an unedited valid launch are required for display. Smash factor divides estimated ball speed by estimated club speed. Both are withheld for implausible ratios. Club identification does not supply speed. Blur, large gaps, shadows and overlapping hands or shaft can bias or invalidate these estimates. Spin remains unavailable. In History, select a player and session and expand Club gapping to compare mean modelled carry for visible shots by club.
