import { Guide } from "./components/Guide";
import { ClubPicker } from "./components/ClubPicker";
import { Guidance, unlockSound } from "./components/Guidance";
import { Dashboard, Pin } from "./components/Dashboard";
import { useEffect, useState } from "react";
import { History as Clock, Settings, ChevronLeft } from "lucide-react";
import { useMonitor } from "./camera/useMonitor";
import { Welcome } from "./components/Welcome";
import { Controls, Environment, Num } from "./components/Controls";
import { Overlay } from "./components/Overlay";
import { Results, History } from "./components/Results";
import { FlightView } from "./components/FlightView";
import { ambient, type Shot, type Point } from "./types";
import { measure } from "./tracking/measurement";
import { flight } from "./physics/flight";
import { save, all, clear, get, set } from "./storage/database";
export default function App() {
  const m = useMonitor(),
    { stage, c, cal, s, demo } = m,
    [w, h] = m.size;
  const [favorite, feature] = useState("Launch angle"),
    [player, selectPlayer] = useState("Owner"),
    [skip, hide] = useState(false),
    [scanning, scan] = useState(false);
  const [tab, page] = useState("monitor"),
    [metric, units] = useState(false),
    [club, pick] = useState("Driver"),
    [env, weather] = useState(ambient);
  const [debug, inspect] = useState(false),
    [marker, mark] = useState(false),
    [shot, review] = useState<Shot | null>(null),
    [mode, edit] = useState(""),
    [replay, play] = useState(0);
  const [history, rows] = useState<Shot[]>([]),
    [session, name] = useState(new Date().toISOString());
  const [last, remember] = useState<Shot | null>(null);
  const [saving, lock] = useState(false);
  const storageError = () =>
    m.warn(
      "Local storage unavailable. Check private browsing or free up space.",
    );
  useEffect(() => {
    get("favorite")
      .then((v) => v && feature(v))
      .catch(storageError);
    get("player")
      .then((v) => v && selectPlayer(v))
      .catch(storageError);
    get("skip")
      .then((v) => hide(!!v))
      .catch(storageError);
    all().then(rows).catch(storageError);
    get("settings")
      .then((v) => {
        if (v) {
          units(v.metric);
          weather(v.env);
          name(v.session);
        }
      })
      .catch(storageError);
  }, []);
  function prefs(next = { metric, env, session }) {
    void set("settings", next).catch(storageError);
  }
  useEffect(() => {
    if (stage === "welcome" || stage === "calibrate") {
      scan(false);
      remember(null);
      review(null);
      edit("");
      mark(false);
      play(0);
    }
  }, [stage]);
  function navigate(next: string) {
    m.home();
    page(next);
    review(null);
    edit("");
    mark(false);
    play(0);
  }
  useEffect(() => {
    if (stage !== "result" || shot) return;
    const a = measure(s, c);
    review({
      id: crypto.randomUUID?.() ?? String(Date.now()),
      date: new Date().toISOString(),
      session,
      camera: demo ? "Synthetic" : m.settings.deviceId || "Camera",
      w,
      h,
      c,
      club,
      player: player.trim() || "Owner",
      env,
      status: s,
      original: s.track,
      ...a,
      flight: a.launch ? flight(a.launch, env) : null,
      spin: null,
      adjust: 0,
      edited: false,
    });
    play(1);
  }, [stage, shot]);
  function recalc(patch: Partial<Shot>) {
    if (!shot) return;
    const updated = { ...shot, ...patch, edited: true },
      a = measure(updated.status, updated.c);
    review({
      ...updated,
      ...a,
      flight: a.launch ? flight(a.launch, env, updated.adjust) : null,
    });
  }
  function point(p: Point, i: number) {
    if (stage === "calibrate") {
      if (marker)
        cal({ ...c, ends: c.ends.length === 2 ? [p] : [...c.ends, p] });
      else {
        const cfg = { ...c, ...p, diameter: 0 };
        m.reset("calibrate", cfg);
      }
      return;
    }
    if (!shot) return;
    if (mode === "Origin") {
      recalc({ c: { ...shot.c, ...p } });
      return;
    }
    const track = [...shot.status.track];
    if (mode === "Delete" && i >= 0) track.splice(i, 1);
    if (mode === "Move" && i >= 0)
      track[i] = { ...track[i], ...p, manual: true };
    if (mode === "Add") {
      const right = track.findIndex((v) => (v.x - p.x) * c.sign > 0),
        k = right < 0 ? track.length : right;
      const a = track[k - 1],
        b = track[k],
        dt = 1000 / (s.fps || 30);
      const t =
        a && b
          ? (a.t + b.t) / 2
          : a
            ? a.t + dt
            : b
              ? b.t - dt
              : (s.impact ?? 0);
      track.splice(k, 0, {
        ...p,
        t,
        score: 0.6,
        blur: 0,
        size: c.diameter,
        manual: true,
      });
    }
    recalc({ status: { ...shot.status, track } });
  }
  useEffect(() => {
    if (stage === "result" && shot && m.continuous)
      void finish(!!shot.launch, true);
  }, [stage, shot, m.continuous]);
  async function finish(accept: boolean, automatic = false) {
    const sequence = m.seq.current;
    if (!shot) return;
    if (accept) {
      lock(true);
      try {
        await save(shot);
        const updated = await all();
        if (sequence !== m.seq.current) return;
        rows(updated);
      } catch {
        if (sequence !== m.seq.current) return;
        m.setContinuous(false);
        storageError();
        return;
      } finally {
        lock(false);
      }
    }
    review(null);
    edit("");
    play(0);
    mark(false);
    if (
      !demo &&
      (m.stream.current?.getVideoTracks()[0]?.readyState !== "live" ||
        m.stream.current?.getVideoTracks()[0]?.muted)
    )
      navigate("monitor");
    else if (automatic) {
      remember(shot);
      m.nextBall();
    } else {
      scan(false);
      remember(accept ? shot : null);
      m.reset("ready");
    }
  }
  async function remove() {
    if (
      !confirm(
        "Permanently delete all shots, calibration and preferences on this device?",
      )
    )
      return;
    try {
      await clear();
      rows([]);
      weather(ambient);
      units(false);
      name(new Date().toISOString());
      pick("Driver");
      inspect(false);
      navigate("monitor");
      location.reload();
    } catch {
      storageError();
    }
  }
  const active = stage !== "welcome";
  return (
    <Pin.Provider
      value={{
        favorite,
        pin: (v) => {
          feature(v);
          void set("favorite", v).catch(storageError);
        },
      }}
    >
      <main>
        <header>
          <button className="brand" onClick={() => navigate("monitor")}>
            <img src="/icon192.png" alt="" />
            OpenLaunch<span>Monitor</span>
          </button>
          <nav>
            <div className="units">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  aria-pressed={metric === v}
                  onClick={() => {
                    units(v);
                    prefs({ metric: v, env, session });
                  }}
                >
                  {v ? "Metric" : "Imperial"}
                </button>
              ))}
            </div>
            <button aria-label="History" onClick={() => navigate("history")}>
              <Clock size={18} />
              <span>History</span>
            </button>
            <button aria-label="Settings" onClick={() => navigate("settings")}>
              <Settings size={19} />
            </button>
          </nav>
        </header>
        {(active || tab !== "monitor") && (
          <div className="row mb-4">
            <button onClick={() => navigate("monitor")}>
              <ChevronLeft size={17} /> Home
            </button>
            <div className="eyebrow">
              {active ? (demo ? "Demo · " : "Live · ") + stage : tab}
            </div>
          </div>
        )}
        {m.error && <section role="alert">{m.error}</section>}
        {!active && tab === "monitor" && (
          <Welcome
            quick={() => {
              unlockSound();
              m.start(false, undefined, true);
            }}
            start={() => {
              unlockSound();
              if (skip) m.start(false);
              else page("guide");
            }}
            demo={() => {
              unlockSound();
              m.start(true);
            }}
          />
        )}
        {tab === "guide" && (
          <Guide
            done={(dont) => {
              hide(dont);
              void set("skip", dont).catch(storageError);
              unlockSound();
              page("monitor");
              m.start(false);
            }}
          />
        )}
        {tab === "settings" && (
          <section>
            <button onClick={() => page("guide")}>Open setup guide</button>
            <h2 className="mt-4">Flight conditions</h2>
            <Environment
              env={env}
              on={(env) => {
                weather(env);
                prefs({ metric, session, env });
              }}
            />
            <p>
              Wind is relative to the target. Positive tailwind assists flight.
              Firmness affects roll only.
            </p>
            <label>
              <input
                type="checkbox"
                checked={debug}
                onChange={(e) => inspect(e.target.checked)}
              />{" "}
              Developer diagnostics
            </label>
            <button className="danger" onClick={remove}>
              Delete all local data
            </button>
          </section>
        )}
        {tab === "history" && (
          <History
            shots={history}
            metric={metric}
            remove={remove}
            newSession={() => {
              const session = new Date().toISOString();
              name(session);
              prefs({ session, metric, env });
              navigate("monitor");
            }}
          />
        )}
        <div className={active ? "layout" : "hidden"}>
          <div>
            <div
              className="preview"
              style={{
                aspectRatio: w + "/" + h,
                maxWidth: "min(100%, " + (68 * w) / h + "vh)",
              }}
            >
              <video
                ref={m.video}
                id="primary"
                className={demo || shot ? "hidden" : "w-full h-full"}
                muted
                playsInline
                autoPlay
              />
              <canvas
                ref={m.canvas}
                className={demo || shot ? "w-full h-full" : "hidden"}
                width="800"
                height="450"
              />
              {!scanning && active && stage !== "camera" && (
                <Overlay
                  {...{
                    w,
                    h,
                    c: shot?.c ?? c,
                    s: shot?.status ?? s,
                    debug,
                    mode: stage === "calibrate" ? "Tap" : mode,
                    onPoint: point,
                    replay,
                    adjust: shot?.adjust ?? 0,
                  }}
                />
              )}
              <Guidance m={m} scanning={scanning} />
            </div>
            {active && !demo && m.settings.width && (
              <p>
                Camera{" "}
                {m.settings.frameRate
                  ? m.settings.frameRate.toFixed(1) + " fps"
                  : "rate unknown"}{" "}
                · {m.settings.width} × {m.settings.height} · 60 fps requested
              </p>
            )}
            {active && c.quick && (stage === "ready" || stage === "armed") && (
              <section>
                <h2>
                  {c.x < 0
                    ? "Finding your ball…"
                    : "Target · " + (c.sign === 1 ? "Right →" : "← Left")}
                </h2>
                <p>
                  {c.x < 0
                    ? "Keep one stationary ball in the box. Leave more space on the side you’re hitting towards."
                    : "Wait for green before hitting. Quick Start assumes a level camera and standard ball size."}
                </p>
                <p>{s.guidance}</p>
                <div className="row">
                  {c.x >= 0 && (
                    <button
                      onClick={() => {
                        m.setContinuous(true);
                        m.nextBall({ ...c, sign: -c.sign });
                      }}
                    >
                      Reverse target
                    </button>
                  )}
                  <button onClick={() => m.start(false)}>Manual setup</button>
                </div>
              </section>
            )}
            {shot && !m.continuous && (
              <>
                <div className="row my-4">
                  <button
                    onClick={() => {
                      edit("");
                      play(replay + 1);
                    }}
                  >
                    Replay tracer
                  </button>
                  <button onClick={() => edit(mode ? "" : "Move")}>
                    {mode ? "Finish correction" : "Correct trajectory"}
                  </button>
                </div>
                {mode && (
                  <section>
                    <div className="row">
                      {["Move", "Delete", "Add", "Origin"].map((v) => (
                        <button
                          key={v}
                          aria-pressed={mode === v}
                          onClick={() => edit(v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <p>
                      Drag to move or tap to apply the selected tool. Added
                      timestamps are interpolated. Dashed lines indicate
                      corrections, gaps or extrapolation.
                    </p>
                    <label>
                      Continuation · {shot.adjust}°
                      <input
                        type="range"
                        min="-10"
                        max="10"
                        value={shot.adjust}
                        onChange={(e) => recalc({ adjust: +e.target.value })}
                      />
                    </label>
                    <button
                      onClick={() => {
                        const a = measure(s, c);
                        review({
                          ...shot,
                          status: s,
                          c,
                          adjust: 0,
                          edited: false,
                          ...a,
                          flight: a.launch ? flight(a.launch, env) : null,
                        });
                        edit("");
                      }}
                    >
                      Reset corrections
                    </button>
                  </section>
                )}
                {shot.flight && (
                  <FlightView flight={shot.flight} replay={replay} />
                )}
              </>
            )}
            {active && (
              <details open={debug}>
                <summary>Developer diagnostics</summary>
                <label>
                  <input
                    type="checkbox"
                    checked={debug}
                    onChange={(e) => inspect(e.target.checked)}
                  />{" "}
                  Show candidate scores
                </label>
                <p>
                  Frames {w} × {h} · {s.fps.toFixed(1)} fps · skipped{" "}
                  {m.dropped} · light {s.light.toFixed(0)} · changed{" "}
                  {(100 * s.shake).toFixed(1)}%
                </p>


                {/* Ball detection diagnostics */}
                {s.diagnostics && (
                  <div className="mt-4">
                    <h3>Ball Detection Diagnostics</h3>

                    <p>
                      Ball candidate:{" "}
                      {s.diagnostics.candidateFound ? "FOUND" : "NOT FOUND"}
                    </p>

                    <p>
                      Camera stable:{" "}
                      {s.diagnostics.stable ? "YES" : "NO"}
                    </p>

                    <p>
                      Consecutive detections:{" "}
                      {s.diagnostics.consecutiveDetections} / 5
                    </p>

                    <p>
                      Circularity score:{" "}
                      {s.diagnostics.candidateScore} / 16
                    </p>
                  </div>
                )}

                <pre>
                  {demo
                    ? "Synthetic · 60 Hz media clock"
                    : JSON.stringify(m.settings, null, 2)}
                </pre>
                {stage === "calibrate" && (
                  <div className="fields">
                    <Num
                      title="Search width (%)"
                      value={c.roi}
                      min={10}
                      max={100}
                      on={(roi) => cal({ ...c, roi })}
                    />
                    <Num
                      title="Lost frames"
                      min={1}
                      max={10}
                      value={c.lost}
                      on={(lost) => cal({ ...c, lost })}
                    />
                  </div>
                )}
              </details>
            )}
          </div>
          <div>
            {active && !shot && (
              <>
                <ClubPicker {...{ m, club, pick, scanning, scan }} />
                {!scanning && (
                  <>
                    <label>
                      Player
                      <input
                        list="players"
                        type="text"
                        maxLength={32}
                        value={player}
                        disabled={stage === "armed" || stage === "tracking"}
                        onChange={(e) => selectPlayer(e.target.value)}
                        onBlur={() => {
                          const v = player.trim() || "Owner";
                          selectPlayer(v);
                          void set("player", v).catch(storageError);
                        }}
                      />
                    </label>
                    <datalist id="players">
                      {[
                        ...new Set([
                          "Owner",
                          ...history.map((s) => s.player || "Owner"),
                        ]),
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </datalist>
                    {!(c.quick && c.x < 0) && (
                      <Controls {...{ m, marker, mark }} />
                    )}
                    {["ready", "armed", "tracking"].includes(stage) &&
                      !last && <Dashboard metric={metric} />}
                  </>
                )}
                {last && (
                  <div className="mt-4">
                    <h3>
                      {last.launch
                        ? "Last shot · Saved"
                        : "Last attempt · Skipped"}
                    </h3>
                    <Results shot={last} metric={metric} />
                    {last.flight && <FlightView flight={last.flight} />}
                  </div>
                )}
              </>
            )}
            {shot && !m.continuous && (
              <>
                <Results shot={shot} metric={metric} />
                <div className="row mt-4">
                  <button
                    disabled={saving}
                    className="primary"
                    onClick={() => finish(true)}
                  >
                    Accept shot
                  </button>
                  <button disabled={saving} onClick={() => finish(false)}>
                    Discard
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </Pin.Provider>
  );
}
