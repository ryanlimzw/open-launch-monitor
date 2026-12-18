import { hasMountCalibration,canCaptureBall } from "../calibration/mount";
import type { Conditions } from "../types";
import { valid } from "../calibration/projection";
import { scenarios } from "../vision/synthetic";
import type { useMonitor } from "../camera/useMonitor";
export type Monitor = ReturnType<typeof useMonitor>;
export function Num({
  title,
  value,
  on,
  min = 0,
  max = 10000,
  step = 1,
}: {
  title: string;
  value: number;
  on: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          if (e.target.value && e.target.validity.valid) on(+e.target.value);
        }}
        onBlur={(e) => {
          e.target.value = String(value);
        }}
      />
    </label>
  );
}
export function Controls({
  m,
  marker,
  mark,
}: {
  m: Monitor;
  marker: boolean;
  mark: (v: boolean) => void;
}) {
  const { stage, c, cal, s, demo } = m;
  if (stage === "camera")
    return (
      <section>
        <h2>Choose camera</h2>
        {m.devices.length ? (
          <>
            <label>
              Camera
              <select
                value={m.settings.deviceId}
                onChange={(e) => m.start(false, e.target.value)}
              >
                {m.devices.map((d, i) => (
                  <option value={d.deviceId} key={i}>
                    {d.label || "Camera " + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={m.toggle}>
              {m.audio ? "Disable microphone" : "Enable optional microphone"}
            </button>
            <button className="primary" onClick={() => m.go("calibrate")}>
              Calibrate camera
            </button>
          </>
        ) : (
          <p>Waiting for camera permission…</p>
        )}
      </section>
    );
  if (stage === "calibrate")
    return (
      <section>
        <h2>Calibrate launch plane</h2>
        <p>
          {marker
            ? "Tap both ends of a horizontal reference beside the ball."
            : "Tap the centre of the ball. Align the ground line with the hitting surface."}
        </p>
        <div className="fields">
          <Num
            title="Height (cm)"
            value={c.height}
            on={(height) => cal({ ...c, height })}
          />
          <Num
            title="Lens to ball (cm)"
            value={c.distance}
            on={(distance) => cal({ ...c, distance })}
          />
          <label>
            Hand
            <select
              value={c.hand}
              onChange={(e) => cal({ ...c, hand: e.target.value })}
            >
              <option>Right</option>
              <option>Left</option>
            </select>
          </label>
          <label>
            Target
            <select
              value={c.sign}
              onChange={(e) => {
                const sign = +e.target.value;
                cal({ ...c, sign, x: demo ? 800 - c.x : c.x });
              }}
            >
              <option value="1">Right →</option>
              <option value="-1">← Left</option>
            </select>
          </label>
        </div>
        <label>
          Ground tilt · {c.roll}°
          <input
            type="range"
            min="-20"
            max="20"
            value={c.roll}
            onChange={(e) => cal({ ...c, roll: +e.target.value })}
          />
        </label>
        <label>
          Search direction · {c.target}°
          <input
            type="range"
            min="0"
            max="60"
            value={c.target}
            onChange={(e) => cal({ ...c, target: +e.target.value })}
          />
        </label>
        {!demo && (
          <p>
            {c.distance < 130
              ? "Very close. Move back outside the swing area."
              : c.distance > 200
                ? "Beyond 2 m. Check that the ball is clearly resolved, and keep a safe distance."
                : "Make sure the phone is well outside the swing area."}
          </p>
        )}
        <small>Apparent diameter · {s.diameter || "Unresolved"} px</small>
        <button
          onClick={() => {
            mark(!marker);
            cal({ ...c, ends: [] });
          }}
        >
          {marker ? "Remove reference" : "Use known-size reference"}
        </button>
        {marker && (
          <Num
            title={"Reference length (cm) · " + c.ends.length + "/2 points"}
            value={c.marker}
            min={1}
            on={(marker) => cal({ ...c, marker })}
          />
        )}
        {c.distance <= c.height && (
          <p>Lens-to-ball distance must exceed camera height.</p>
        )}
        {c.x >= 0 && !s.diameter && c.ends.length !== 2 && (
          <p>Tap the ball centre again or use a horizontal reference.</p>
        )}
        <button
          className="primary"
          disabled={
            !valid({ ...c, diameter: s.diameter || c.diameter }) ||
            (marker && c.ends.length !== 2)
          }
          onClick={m.ready}
        >
          Check readiness
        </button>
      </section>
    );
  const ready = stage === "ready";
  return (
    <section>
      <h2>
        {ready
          ? m.waiting
            ? "Waiting for next ball"
            : "Pre-shot check"
          : stage === "result"
            ? "Processing shot"
            : stage === "tracking"
            ? "Tracking ball"
            : "Armed"}
      </h2>
      <p>
        {ready
          ? "Use a tripod and keep the ball visible. Detection is automatic."
          : "Waiting for visual confirmation of ball flight."}
      </p>
      <div className="row my-4">
        {[
          "Tripod required",
          s.light < 50 ? "Dim" : "Light OK",
          "Processing " + s.fps.toFixed(0) + " fps",
        ].map((v, i) => (
          <span
            className="chip"
            key={i}
            style={{
              color: [false, s.light < 50, s.fps < 50][i] ? "#ffcd81" : "",
            }}
          >
            {v}
          </span>
        ))}
      </div>
      {s.fps < 50 && (
        <p>
          Low frame rate. Fast shots may leave the frame before tracking is
          possible.
        </p>
      )}
      {demo && ready && (
        <label>
          Demo scenario
          <select value={m.scene} onChange={(e) => m.scenario(e.target.value)}>
            {scenarios.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      )}
      {ready && !s.present && (
        <p role="status">{s.guidance || "Place one ball at the mark."}</p>
      )}
      {ready && !m.waiting && (
        <label>
          <input
            type="checkbox"
            checked={m.continuous}
            onChange={(e) => m.setContinuous(e.target.checked)}
          />{" "}
          Hands-free practice
          <p>
            Save valid shots automatically. Skip uncertain results. Re-arm after
            ball confirmation.
          </p>
        </label>
      )}
      {m.waiting && ready && (
        <div role="status">
          {c.quick ? (s.ballMoving ? "Ball moving · waiting to settle" : s.readyToArm ? (hasMountCalibration(c) ? "Ball still for 1 second · armed" : "Ball still for 1 second · arming capture only; position needed for metrics") : "Detecting ball · hold still for 1 second") : s.holdMs > 0
            ? "Hold still for " + ((Math.max(0, 1000 - s.holdMs)) / 1000).toFixed(1) + " s"
            : "Looking for a ball"}
          {!c.quick && <progress className="w-full" max={2000} value={s.holdMs} />}
        </div>
      )}
      {ready && !c.quick && !m.waiting && (
        <button
          disabled={m.armPending || s.ballMoving || !s.readyToArm || !canCaptureBall(c)}
          className="primary"
          onClick={m.arm}
        >
          {m.armPending?"Arming…":"Arm launch monitor"}
        </button>
      )}
      {m.continuous && (!ready || m.waiting) ? (
        <button
          onClick={() => {
            m.setContinuous(false);
            m.reset("ready");
          }}
        >
          Stop hands-free practice
        </button>
      ) : (
        <button
          onClick={() =>
            ready && c.quick
              ? m.start(false)
              : m.reset(ready ? "calibrate" : "ready")
          }
        >
          {ready ? "Recalibrate" : "Disarm"}
        </button>
      )}
    </section>
  );
}
export function Environment({
  env,
  on,
}: {
  env: Conditions;
  on: (e: Conditions) => void;
}) {
  return (
    <div className="fields">
      {(
        [
          ["rho", "Sea-level density (kg/m³)", 0.5, 2, 0.001],
          ["elevation", "Elevation (m)", -500, 7000, 1],
          ["wind", "Tailwind (m/s)", -40, 40, 0.1],
          ["cross", "Right wind (m/s)", -40, 40, 0.1],
          ["firmness", "Firmness", 0, 1, 0.05],
        ] as const
      ).map(([k, title, min, max, step]) => (
        <Num
          key={k}
          {...{ title, min, max, step }}
          value={env[k]}
          on={(v) => on({ ...env, [k]: v })}
        />
      ))}
    </div>
  );
}
