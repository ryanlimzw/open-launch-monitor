import { Dashboard } from "./Dashboard";
import { useState } from "react";
import { display } from "../units";
import type { Shot } from "../types";
import { Overlay } from "./Overlay";
import { FlightView } from "./FlightView";
import { download } from "../storage/export";
import { CAMERA_MODE_LABELS,normalizeCameraMode } from "../camera/mode";
export function Results({ shot: s, metric }: { shot: Shot; metric: boolean }) {
  const f = s.flight,
    u = metric ? "m" : "yd";
  return (
    <section className="resultPanel">
      <div className="eyebrow">
        {CAMERA_MODE_LABELS[normalizeCameraMode(s.cameraMode)]} · {s.player || "Owner"} · {s.club} · {s.confidence}/100 confidence
      </div>
      {s.edited && <p>Manually corrected · Continuation {s.adjust}°</p>}
      <Dashboard shot={s} metric={metric} />
      <h3>Modelled · no spin</h3>
      <p>
        Flight {display(f?.time)} s · Roll {display(f?.roll, metric)} {u} ·
        Offline{" "}
        {f?.offline == null
          ? "Unavailable"
          : display(f.offline, metric) + " " + u}
      </p>
      <h3>Observed</h3>
      <p>
        {s.original.length} detected points · {s.status.fps.toFixed(1)} fps ·{" "}
        {s.status.audio === null ? "No matched audio" : "Audio spike matched"}
      </p>
      <p>Spin · Unavailable</p>
      {s.warnings.map((x) => (
        <p className="text-amber-200" key={x}>
          {x}
        </p>
      ))}
    </section>
  );
}
export function History({
  shots,
  metric,
  newSession,
  remove,
}: {
  shots: Shot[];
  metric: boolean;
  newSession: () => void;
  remove: () => void;
}) {
  const [club, filter] = useState("All clubs"),
    [session, choose] = useState("All sessions"),
    [demo, test] = useState(false),
    [id, show] = useState("");
  const [player, selectPlayer] = useState("");
  const rows = shots.filter(
    (s) =>
      (!player || (s.player || "Owner") === player) &&
      (club === "All clubs" || s.club === club) &&
      (session === "All sessions" || s.session === session) &&
      (demo || s.camera !== "Synthetic"),
  );
  const selected = rows.find((s) => s.id === id);
  function average(a: (number | undefined)[], speed = false) {
    const v = a.filter((x): x is number => x != null);
    return v.length
      ? display(v.reduce((sum, x) => sum + x, 0) / v.length, metric, speed)
      : "—";
  }
  return (
    <div className="layout">
      <section>
        <h2>Session history</h2>
        <label>
          Player
          <select value={player} onChange={(e) => selectPlayer(e.target.value)}>
            <option value="">All players</option>
            {[...new Set(shots.map((s) => s.player || "Owner"))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <div className="fields">
          <label>
            Session
            <select value={session} onChange={(e) => choose(e.target.value)}>
              {["All sessions", ...new Set(shots.map((s) => s.session))].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Club
            <select value={club} onChange={(e) => filter(e.target.value)}>
              {["All clubs", ...new Set(shots.map((s) => s.club))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            checked={demo}
            onChange={(e) => test(e.target.checked)}
          />{" "}
          Include demo shots
        </label>
        <h3>{rows.length} shots · averages</h3>
        <p>
          Estimated speed{" "}
          {average(
            rows.map((s) => s.launch?.speed),
            true,
          )}{" "}
          {metric ? "m/s" : "mph"} · Modelled carry{" "}
          {average(rows.map((s) => s.flight?.carry))} {metric ? "m" : "yd"}
        </p>
        <details>
          <summary>
            Club gapping · modelled carry ({metric ? "m" : "yd"})
          </summary>
          {[...new Set(rows.map((s) => s.club))]
            .map((club) => {
              const values = rows
                .filter((s) => s.club === club && s.flight)
                .map((s) => s.flight!.carry);
              return {
                club,
                count: values.length,
                mean: values.reduce((a, b) => a + b, 0) / values.length,
              };
            })
            .filter((x) => x.count)
            .sort((a, b) => b.mean - a.mean)
            .map(({ club, count, mean }, i, arr) => (
              <p key={club}>
                {club} · {count} shots · {display(mean, metric)}{" "}
                {i > 0 && " · Gap " + display(arr[i - 1].mean - mean, metric)}
              </p>
            ))}
        </details>
        <FlightView shots={rows} />
        <div className="row mt-4">
          <button onClick={newSession}>New session</button>
          {(["json", "csv"] as const).map((f) => (
            <button
              key={f}
              disabled={!rows.length}
              onClick={() => download(rows, f)}
            >
              Export {f.toUpperCase()}
            </button>
          ))}
        </div>
        <button className="danger" onClick={remove}>
          Delete all local data
        </button>
      </section>
      <div>
        {!rows.length && (
          <section>
            No shots in this view. Accept a shot to save it here.
          </section>
        )}
        {rows.map((s) => (
          <button className="shot" key={s.id} onClick={() => show(s.id)}>
            {s.camera === "Synthetic" ? "Demo · " : ""}
            {CAMERA_MODE_LABELS[normalizeCameraMode(s.cameraMode)]} · {s.club} · {new Date(s.date).toLocaleString()}{" "}
            <span>
              Est. {display(s.launch?.speed, metric, true)}{" "}
              {metric ? "m/s" : "mph"}
            </span>
          </button>
        ))}
        {selected && (
          <>
            <div
              className="preview my-3"
              style={{ aspectRatio: selected.w + "/" + selected.h }}
            >
              <Overlay
                w={selected.w}
                h={selected.h}
                c={selected.c}
                s={selected.status}
                debug={false}
                mode=""
                onPoint={() => {}}
                replay={1}
                adjust={selected.adjust}
              />
            </div>
            <Results shot={selected} metric={metric} />
            {selected.flight && <FlightView flight={selected.flight} />}
          </>
        )}
      </div>
    </div>
  );
}
