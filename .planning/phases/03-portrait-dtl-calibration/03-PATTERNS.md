# Phase 3: Portrait DTL Calibration - Pattern Map

**Generated:** 2026-12-19
**Sources:** `03-CONTEXT.md`, `ROADMAP.md`, `REQUIREMENTS.md`, existing source tree.

This map lists the files Phase 3 will likely create or change, the closest existing analog for each, and the concrete code excerpts to copy. It does not prescribe a full design; it shows the patterns already in the codebase.

---

## File Map (role and data flow)

| File | Role | Data flow | Closest analog |
|---|---|---|---|
| `src/types.ts` (modify) | Shared domain types | Types flow to worker, monitor, components, storage | Existing `Calibration`, `DTLCamera`, `Shot` |
| `src/calibration/dtl.ts` (new, name is discretion) | Pure DTL calibration math | Ball detection + IMU + heading + height -> DTL camera profile and warnings | `src/calibration/mount.ts`, `src/calibration/projection.ts`, `src/physics/dtlProjection.ts` |
| `src/physics/dtlProjection.ts` (read/possibly reuse) | DTL camera convention | `DTLCamera` -> pixels | Existing file |
| `src/camera/imu.ts` (new, name is discretion) | Device orientation / IMU access | `DeviceOrientationEvent` -> pitch/roll/heading with fallback | Browser API pattern in `src/camera/capture.ts` and `src/settings/usePreferences.ts` |
| `src/settings/preferences.ts` (modify) | Persisted preferences | `dtlHeightCm` (or similar) default + validation | Existing `rollingShutterMs`, `cameraMode` |
| `src/settings/usePreferences.ts` (read) | Preference state/write queue | `update()` -> IndexedDB | Existing file |
| `src/camera/mode.ts` (modify or read) | Mode enum and setup copy | `cameraSetupCopy(mode)` drives Guide text | Existing file |
| `src/camera/useMonitor.ts` (modify) | Monitor lifecycle and calibration stage | Stage changes, `reset`, `warn`, `nextBall`, `arm` | Existing file |
| `src/components/TripodSetup.tsx` (read or adapt) | Setup/calibration form pattern | Form -> `m.reset` / IndexedDB `set("mount", ...)` | Existing file |
| `src/components/DtlSetup.tsx` (new, name is discretion) | DTL setup panel + live distance hint + lens height + warnings | `m` + preferences -> UI | `TripodSetup.tsx`, `Controls.tsx` |
| `src/components/Guide.tsx` (modify) | First-run setup guidance | `cameraSetupCopy(mode)` -> cards/SVG | Existing file |
| `src/components/Guidance.tsx` (modify for overlay badge/hint) | Preview status and aim guide | `m` stage/status -> DOM overlay | Existing file |
| `src/components/Overlay.tsx` (modify) | Canvas overlay drawing | `Calibration` + `Status` -> canvas paths | Existing file |
| `src/App.tsx` (modify) | Screen composition | Wires components and warnings | Existing file |
| `src/tracking/measurement.ts` (read/modify warning path) | Shot warnings | `measure()` -> `warnings[]` | Existing file |
| `src/tests/dtl-calibration.test.ts` (new) | Unit tests for calibration math/IMU fallback/scale warnings | Pure function calls | `src/tests/dtl-physics.test.ts`, `elevated.test.ts` |
| `src/tests/preferences.test.ts` (extend) | Preference default/validation tests | `readPreferences` | Existing file |
| `src/tests/camera-mode.test.ts` (extend) | DTL setup guidance copy tests | `cameraSetupCopy` | Existing file |
| `src/tests/monitor-lifecycle.test.tsx` or new UI test (extend/new) | Hook and component behavior | `useMonitor` + `react-test-renderer` | Existing test files |

---

## Reusable helpers and constants

- **Ball diameter:** `0.04267` m (42.67 mm). Used in:
  - `src/calibration/projection.ts:8` — `: c.diameter / 0.04267;`
  - `src/physics/constants.ts:5-11` — `ball.radius = 0.021335`, so `ball.radius * 2 = 0.04267`.
  - `src/vision/address.ts:5`, `src/components/Overlay.tsx:66` — `scale(c) * 0.04267`.
- **Pixel scale from ball:** `scale(c)` in `src/calibration/projection.ts:5-9` returns `c.diameter / 0.04267` when no reference `ends` are set (px per metre).
- **Nominal portrait profile:** `syntheticCamera` in `src/physics/synthetic.ts:12-24`:
  `width: 1080, height: 1920, focalLength: 1272, cx: 540, cy: 960, distortion: {k1: 0, k2: 0}, rollingShutterMs: 8`.
  Projection formula in `src/physics/dtlProjection.ts:75`: `diameter = focalLength * ballDiameter / depth`.
  So `depth_m = focalLength * 0.04267 / diameter_px`. For phone distance guidance (D-15):
  - `2 m -> ~27 px`, `3 m -> ~18 px`, `4 m -> ~14 px`.
  - Half vertical FOV = `atan(960 / 1272) ≈ 37.05°`. Minimum level distance ≈ `height / tan(37.05°) ≈ 1.33 * height`.
- **`rad` (deg -> rad):** `src/calibration/projection.ts:3` — `export const rad = Math.PI / 180;`.
- **Canonical DTL camera type:** `DTLCamera` in `src/types.ts:126-141`.
- **Side-On unaffected:** `valid(c)` and `plane(p, c)` in `src/calibration/projection.ts` must keep existing behavior when `cameraMode`/DTL fields are absent.

---

## File details and excerpts

### 1. `src/types.ts` (modify, additive only)

Role: shared types for calibration, camera, status, shot.

Current `Calibration` (`src/types.ts:4-23`):
```ts
export type Calibration = Point & {
  searchBox?: NormalizedBox | null;
  height: number;
  distance: number;
  hand: string;
  quick?: boolean;
  view?: "level" | "elevated";
  groundDistance?: number;
  mountConfirmed?: boolean;
  elevatedOrigin?: Point & { diameter:number };
  manualAddress?: boolean;
  addressConfirmed?: boolean;
  search?: Point;
  sign: number;
  roll: number;
  target: number;
  diameter: number;
  marker: number;
  ends: Point[];
  roi: number;
  lost: number;
};
export const initial: Calibration = { x: -1, y: -1, height: 100, distance: 300, hand: "Right", sign: 1, roll: 0, target: 0, diameter: 0, marker: 30, ends: [], roi: 100, lost: 3 };
```

`DTLCamera` (`src/types.ts:126-141`):
```ts
export type DTLCamera = {
  center: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  width: number;
  height: number;
  focalLength: number;
  cx: number;
  cy: number;
  distortion?: { k1: number; k2?: number };
  rollingShutterMs?: number;
  ballDiameter?: number;
};
```

`Shot` (`src/types.ts:201-221`) already has `cameraMode?: CameraMode` and `warnings: string[]`.

Pattern to follow: add optional DTL calibration fields (e.g. `dtl?: DtlCalibration`) rather than changing existing required fields, so legacy saved calibration and Side-On tests remain valid. `initial` is spread widely (`{...initial}` in `useMonitor.ts`, tests); do not add non-optional fields there without defaults.

Analog: Phase 1 added `cameraMode?: CameraMode` to `Shot` and normalized missing values in `src/storage/database.ts:4`.

### 2. `src/calibration/mount.ts` (analog for pure calibration math)

Role: pure geometry, validity gating, no React.
```ts
// src/calibration/mount.ts:1-16
export const ELEVATED_DEFAULTS = {view:"elevated" as const,height:150,groundDistance:100,mountConfirmed:false};
export function mountGeometry(c:Calibration) { ... return {valid, range, sin, cos, pitch}; }
export function hasMountCalibration(c:Calibration) { ... }
export function canCaptureBall(c:Calibration) { ... }
```
Pattern: pure functions that reject non-finite input and return a `{ valid, ... }` object; unit tests in `src/tests/elevated.test.ts` call them directly with `initial` fixtures.

### 3. `src/calibration/projection.ts` (analog + scale helper)

```ts
// src/calibration/projection.ts:3-8
export const rad = Math.PI / 180;
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function scale(c: Calibration) {
  return c.ends.length === 2
    ? (dist(c.ends[0], c.ends[1]) * 100) / c.marker
    : c.diameter / 0.04267;
}
```
Note `valid(c)` requires `hasMountCalibration(c)` and `scale(c) > 80` (Side-On). DTL validation should use its own function, not weaken `valid()`.

### 4. `src/physics/dtlProjection.ts` (authoritative convention)

```ts
// src/physics/dtlProjection.ts:27-41, 66-79
const [yaw, pitch, roll] = [camera.yaw, camera.pitch, camera.roll];
// world: X right, Y downrange, Z up; camera: x right, y down, z forward
pixel: { x: camera.cx + camera.focalLength * xn * radial,
         y: camera.cy + camera.focalLength * yn * radial },
diameter: (camera.focalLength * (camera.ballDiameter ?? ball.radius * 2) * radial) / depth,
```
Use this module for the "expected ball pixel size" check and to keep angle signs consistent. Angles are in radians here.

### 5. `src/settings/preferences.ts` (extend)

```ts
// src/settings/preferences.ts:5-20
export type MonitorPreferences = {
  searchBox:NormalizedBox|null;
  detectionSound:boolean;readySound:boolean;volume:number;
  light:LightMode;diagnostics:boolean;handsFree:boolean;cameraMode:CameraMode;rollingShutterMs:number;
};
export const DEFAULT_PREFERENCES:MonitorPreferences={...,cameraMode:DEFAULT_CAMERA_MODE,rollingShutterMs:0};
export function readPreferences(raw:unknown):MonitorPreferences {
  const v=(raw&&typeof raw==="object"?raw:{}) as Partial<MonitorPreferences>;
  ...
  rollingShutterMs:typeof v.rollingShutterMs==="number"&&Number.isFinite(v.rollingShutterMs)&&v.rollingShutterMs>=0?v.rollingShutterMs:DEFAULT_PREFERENCES.rollingShutterMs,
  ...
}
```
Pattern for saved lens height (D-05): add a finite number default (cm), validate range (similar to `SettingsPage.tsx` min 10 max 1000) and fall back to default. `usePreferences.update()` calls `readPreferences({...current,...patch})`, so the new field must be included in `readPreferences`.

Tests: `src/tests/preferences.test.ts` writes through `set("monitorPreferences", ...)` with `fake-indexeddb/auto` and asserts exact equality with `DEFAULT_PREFERENCES`. Adding a field changes that object; update expected values there deliberately.

### 6. `src/camera/useMonitor.ts` (extend lifecycle)

Key seams:
- `Stage` union (`useMonitor.ts:29-36`): `"welcome" | "camera" | "calibrate" | "ready" | "armed" | "tracking" | "result"`.
- `const [error, warn] = useState("")` (`:48`). `warn` is exposed in the returned object (`:497`). `App.tsx` shows `m.error` in a `role="alert"` section and `Guidance`/`TripodSetup` call `m.warn(...)`. Note: `warn` is a single string, and `reset()`/`start()`/`home()` clear it (`warn("")` at `:104`, `:162`). Multiple simultaneous warnings need either a separate list (e.g. `warnings: string[]` state) or composed text — do not silently lose peer warnings.
- `reset(next, cfg = c)` (`:147-158`): updates `current.current`, sets calibration, clears status, posts `{kind:"setup", c}`, and changes stage.
- `ready()` (`:418-429`): saves calibration to `set("camera", {id,width,height,c})`, clears warning, `reset("ready", cfg)`.
- `nextBall(cfg = c)` (`:430-433`): `reset("ready", cfg)` and restores waiting.
- `arm()` (`:434-441`): gated by `canCaptureBall(current.current.c)`.
- Per-frame handler (`:180-190`) auto-fills `x,y,diameter` from `data.found` when `c.quick` and moves to `"ready"`. DTL automatic calibration can hook here or in a dedicated stage.
- Quick start stored mount load (`:369-375`) reads `get("mount")`; a DTL height preference is loaded through `preferences` instead.
- Worker protocol messages are `setup | arm | address | frame` (`src/types.ts:223-226`); worker is in `src/workers/visionProcessor.ts`. Add fields to calibration/setup messages only additively.

Test analog: `src/tests/monitor-lifecycle.test.tsx` mocks `../camera/capture` and `../storage/database`, stubs `Worker` with a `FakeWorker` whose `postMessage` records messages and can emit replies; uses `react-test-renderer` `act`/`create`.

### 7. IMU / device orientation (new module; browser API pattern)

No existing IMU code. Existing browser-permission patterns:
- `src/camera/capture.ts` uses `navigator.mediaDevices` and maps `DOMException` names (`NotAllowedError`, `NotFoundError`, `NotReadableError`) to messages (`useMonitor.ts:392-408`).
- `navigator.permissions` / optional capabilities are checked defensively with `?.` (e.g. torch capability in `Guidance.tsx:24-28` and `SettingsPage.tsx:20`).

Recommended pattern: a small hook/module using `DeviceOrientationEvent` with an iOS-style `requestPermission` check (`typeof (DeviceOrientationEvent as ...).requestPermission === "function"`), feature detection, and a normalized result `{ status: "available" | "denied" | "unsupported", pitch, roll, heading }`. Missing/denied -> `pitch = 0, roll = 0` plus warning (D-10). Keep math in a pure helper so it can be tested without `window`.

### 8. `src/components/TripodSetup.tsx` (setup panel analog)

```tsx
// src/components/TripodSetup.tsx:4-25
export function TripodSetup({m}:{m:Monitor}) {
  const {c}=m,g=mountGeometry(c);
  const edit=(patch:Partial<typeof c>)=>m.reset("ready",{...c,...patch,mountConfirmed:false,elevatedOrigin:undefined});
  return <details open={!c.mountConfirmed}><summary>Tripod position · ...</summary><section>
    ...
    <button className="primary" disabled={...} onClick={async()=>{
      const cfg={...c,mountConfirmed:true,...};
      try{await set("mount",{view:cfg.view,height:cfg.height,groundDistance:cfg.groundDistance,mountConfirmed:true});}
      catch{m.warn("Tripod position applies to this session but could not be saved.");}
      m.nextBall(cfg);
    }}>Apply tripod position</button>
  </section></details>;
}
```
Patterns: `<details open={!confirmed}>`, `<label>` wrapping inputs, `.fields` grid, `role="alert"` for blocking/strong warnings, `warn` fallback when IndexedDB write fails, and "applies this session" wording.

### 9. `src/components/Guidance.tsx` (preview overlay/badge analog)

```tsx
// src/components/Guidance.tsx:7-9, 80-98
export function Guidance({ m, scanning, preferences, onSettings }: { ... }) {
  const { stage, s, c, size: [w, h] } = m;
  ...
  if (!ready && stage!=="armed" && stage !== "tracking" && !(stage === "result" && m.continuous)) return null;
  return (<>
    <div className={"aim " + (armed ? "locked" : "") + (...)} aria-hidden="true"> ... </div>
    <div className="signals">
      <strong role="status">{ ... status text ... }</strong>
      ...
    </div>
  </>);
}
```
Pattern for the trust status badge (D-11): a `<strong role="status">` in `.signals` with short text and a reason; optional live distance hint can sit beside it. `aria-hidden="true"` on purely visual aim guides.

### 10. `src/components/Overlay.tsx` (canvas overlay analog)

```tsx
// src/components/Overlay.tsx:6-27, 62-84
export function Overlay({ w, h, c, s, debug, mode, onPoint, replay, adjust }: {...}) {
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!, unit = Math.max(w, h) / 700;
    function draw(now: number) {
      ctx.clearRect(0, 0, w, h);
      ...
      const line = (a: Point, b: Point) => { ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); };
      const circle = (p: Point, r: number, fill = false) => { ctx.beginPath(); ctx.arc(p.x,p.y,r,0,Math.PI*2); fill ? ctx.fill() : ctx.stroke(); };
      const d = Math.max(6, scale(c) * 0.04267 || s.diameter);
      ...
      ctx.setLineDash([6 * unit, 5 * unit]);
      line(c, {...});
      ...
      circle(c, d / 2);
      for (const p of c.ends) circle(p, 5 * unit, true);
    }
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [w, h, c, s, debug, mode, replay, adjust]);
  return <canvas aria-label="Ball and launch guides" ref={ref} width={w} height={h} className="absolute inset-0 w-full h-full" ... />;
}
```
Patterns: dashed lines for guides (`setLineDash`), solid circle for confirmed ball, `unit` scaling by image size, colors `#c1ff69` (green) / `#ffc477` (amber) / `#ffffffca`. DTL branch (only when DTL calibration is present) must leave the Side-On drawing untouched.

### 11. `src/App.tsx` (composition analog)

- Preview wraps `<video>`, `<canvas>`, `<Overlay .../>`, `<Guidance .../>`, `<SearchRegion .../>` in `.preview` (`App.tsx` around the `.preview` div).
- `<Guide mode={preferences.values.cameraMode} done={...}/>` is opened from Welcome (`page("guide")`) and from Settings (`onGuide`).
- `m.error` renders as `{m.error && <section role="alert">{m.error}</section>}` near the top.
- Shot creation reads `cameraMode: preferences.values.cameraMode` and `...a` from `measure(s, c)` which includes `warnings`.
- `point(p, i)` handles `stage === "calibrate"` taps (Side-On calibration). Automatic-only DTL (D-01) should not route DTL taps through manual calibration controls.

### 12. Warnings path

Two existing channels:
1. **Session warning:** `m.warn("...")` -> `m.error` -> `App.tsx` `role="alert"`. Cleared by `home()`, `start()`, `ready()`.
2. **Shot warnings:** `measure(s, c)` in `src/tracking/measurement.ts:39-205` returns `{ launch, confidence, warnings: string[] }`; pushed into `Shot.warnings` via `...a` in `App.tsx`. Examples:
```ts
// src/tracking/measurement.ts:191-199
const warnings = ["No spin model. Carry may differ substantially from real flight."];
if (lateral === null) warnings.push("Face-on projection only. Direction and offline distance unavailable.");
if (c.manualAddress) warnings.push("Ball centre and diameter supplied by the user. ...");
if (s.fps < 50) warnings.push("Low frame rate limits tracking.");
if (c.view==="elevated") warnings.push("Elevated-view calibrated estimate assumes ...");
if (c.quick && c.view!=="elevated") warnings.push("Quick Start assumes a level face-on view and standard ball size. ...");
```
Tests assert on `result.warnings.join(" ")` containing a keyword (`src/tests/elevated.test.ts`).

For DTL, warnings are non-blocking (D-12) except no-ball calibration stop (D-01). Prefer carrying structured DTL calibration status (badge level + reason + warning list) so both the trust overlay and `Shot.warnings` can show the same reasons.

### 13. `src/components/Guide.tsx` and `src/camera/mode.ts` (setup guidance)

```ts
// src/camera/mode.ts:5-11
export function cameraSetupCopy(mode: CameraMode) {
  return mode === "dtl"
    ? { title: "Set up your Portrait DTL monitor", position: "Mount your phone upright in the range bay, ...", frame: "Keep the ball and the downrange flight area visible. ..." }
    : { title: "Set up your Side-On monitor", ... };
}
```
`Guide.tsx:4-47` builds setup cards from `setup.position` and `setup.frame` and has an inline SVG; the `mode === "dtl"` note at line 142 currently says DTL is "added in the DTL capture phase" and should be replaced by real DTL guidance (portrait 9:16, 1x rear lens, 2.5-3.5 m behind ball, lens height measuring, level on tripod, safe range setup, alignment without tape).

`src/tests/camera-mode.test.ts` asserts `cameraSetupCopy("dtl").title` contains `"Portrait DTL"` and `.position` contains `"upright"`. Keep those substrings.

### 14. `src/components/SettingsPage.tsx` (settings form analog)

- `Camera mode` section at `:33-38` uses `<select value={p.cameraMode} onChange={e=>prefs.update({cameraMode:...})}>`.
- `Phone position` section at `:63-81` edits lens height and horizontal distance as string state, validates via `Number(...)`, calls `prefs.updateMount(draft)` and `m.reset("ready", {...m.c, ...draft, quick:true, ends:[], x:-1,y:-1,diameter:0,elevatedOrigin:undefined})`.
- For DTL lens height preference: follow `prefs.update({...})` (live saved preference) with `type="number"`, `min=10`, `max=1000`, plus measuring guidance text, and show the derived minimum phone distance.

### 15. Tests

- Pure calibrations: `src/tests/dtl-physics.test.ts` and `src/tests/elevated.test.ts` use direct function imports, `toBeCloseTo`, and explicit fixtures built from `initial`/`ambient`. New `dtl-calibration.test.ts` should follow this.
- Preferences: `src/tests/preferences.test.ts` with `fake-indexeddb/auto`, `set/get/clear`; `src/tests/shared-timing.test.ts:34-39` tests default + invalid-value coercion for `rollingShutterMs`.
- Mode copy: `src/tests/camera-mode.test.ts` substring assertions.
- Hook: `src/tests/monitor-lifecycle.test.tsx` uses mocked `capture`/`database` and a `FakeWorker` with `emit`/`acknowledge`; `vi.stubGlobal("Worker", FakeWorker)` and `api.start(false, undefined, true)`.
- UI components: `src/tests/guidance-audio.test.tsx` uses `react-test-renderer` `create`/`act`/`root.update`, fake `Monitor` objects cast `as unknown as Monitor`, and a simple fake `track` for camera capabilities.

### 16. Verification/build commands (already used in Phase 1/2)

- `npm test -- --run src/tests/dtl-physics.test.ts src/tests/pipeline.test.ts`
- `npm test -- --run`
- `npm run build`

---

## Gaps / notes for the planner

- No OpenCV/homography library exists in the repo; do not add heavy CV dependencies (out of scope in `REQUIREMENTS.md`). CAL-05 is satisfied by always using the fixed nominal profile (D-07) and reporting it in calibration status.
- There is no existing IMU, heading, or device-orientation code. The new module and its fallback tests are new work.
- `m.warn` holds only one string and is cleared by `ready()`/`reset()`; multiple DTL warnings (ball-size mismatch, tilt/drift, no-IMU assumed level) need a list or composed message so warnings are not overwritten.
- `Calibration` has no DTL-specific fields yet; all additions should be optional with defaults so Side-On tests, legacy saved calibrations, and `{...initial}` fixtures stay valid.
- `src/workers/visionProcessor.ts` consumes `setup`/`arm`/`address` messages; changing calibration shape requires checking it still reads Side-On fields unchanged. Read it before editing message contracts.

## PATTERN MAPPING COMPLETE
