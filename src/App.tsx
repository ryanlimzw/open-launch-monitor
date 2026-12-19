import { Companion } from "./components/Companion";
import { SearchRegion } from "./components/SearchRegion";
import { DEFAULT_SEARCH_BOX } from "./vision/region";
import { SettingsPage } from "./components/SettingsPage";
import { usePreferences } from "./settings/usePreferences";
import { hasMountCalibration } from "./calibration/mount";
import { PhotoCheck } from "./components/PhotoCheck";
import { Guide } from "./components/Guide";
import { ClubPicker } from "./components/ClubPicker";
import { Guidance, unlockSound } from "./components/Guidance";
import { Dashboard, Pin } from "./components/Dashboard";
import { useEffect, useState } from "react";
import { History as Clock, Settings, ChevronLeft } from "lucide-react";
import { useMonitor } from "./camera/useMonitor";
import { Welcome } from "./components/Welcome";
import { Controls, Environment, Num } from "./components/Controls";
import { DtlSetup } from "./components/DtlSetup";
import { useDtlImu } from "./camera/imu";
import { Overlay } from "./components/Overlay";
import { Results, History } from "./components/Results";
import { FlightView } from "./components/FlightView";
import { ambient, type Shot, type Point, type NormalizedBox, type DtlPose, type DtlPoseStatus } from "./types";
import { measure } from "./tracking/measurement";
import { applyLivePose } from "./calibration/dtl";
import { flight } from "./physics/flight";
import { save, all, clear, get, set } from "./storage/database";
export default function App() {
  const preferences = usePreferences();
  const m = useMonitor(preferences.values,preferences.mount),
    { stage, c, cal, s, demo } = m,
    [w, h] = m.size;
  const imu=useDtlImu(preferences.values.cameraMode === "dtl" && stage !== "welcome");
  const [manualTilt, setManualTilt] = useState({ pitchDeg: 0, rollDeg: 0, active: false });
  const dtlPose: DtlPose & { imuStatus: DtlPoseStatus } = imu.status === "live" ? { ...imu.pose, imuStatus: "live" } : manualTilt.active ? { pitchDeg: manualTilt.pitchDeg, rollDeg: manualTilt.rollDeg, headingDeg: imu.pose.headingDeg, imuStatus: "manual" } : { ...imu.pose, imuStatus: "assumed" };
  useEffect(()=>{if(preferences.values.cameraMode==="dtl")m.setDtlPose(dtlPose);},[preferences.values.cameraMode,imu.pose.pitchDeg,imu.pose.rollDeg,imu.pose.headingDeg,imu.status,manualTilt.pitchDeg,manualTilt.rollDeg,manualTilt.active]);
  const [favorite, feature] = useState("Launch angle"),
    [player, selectPlayer] = useState("Owner"),
    [skip, hide] = useState(false),
    [scanning, scan] = useState(false);
  const [tab, page] = useState("monitor"),
    [metric, units] = useState(false),
    [club, pick] = useState("Driver"),
    [env, weather] = useState(ambient);
  const debug=preferences.values.diagnostics;
  const inspect=(diagnostics:boolean)=>preferences.update({diagnostics});
  const [marker, mark] = useState(false),
    [shot, review] = useState<Shot | null>(null),
    [mode, edit] = useState(""),
    [replay, play] = useState(0);
  const [history, rows] = useState<Shot[]>([]),
    [session, name] = useState(new Date().toISOString());
  const [regionEditing,setRegionEditing]=useState(false);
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
      setRegionEditing(false);
      scan(false);
      remember(null);
      review(null);
      edit("");
      mark(false);
      play(0);
    }
  }, [stage]);
  function openSettings() {
    if(stage==="tracking"||stage==="result"||saving)return;
    setRegionEditing(false);m.pause();page("settings");
  }
  function resumeMonitor() {setRegionEditing(false);page("monitor");m.resume();}
  function applySearchBox(box:NormalizedBox|null) {
    m.pause();
    preferences.update({searchBox:box,handsFree:true});m.setContinuous(true);
    m.reset("ready",{...c,quick:true,searchBox:box,x:-1,y:-1,diameter:0,elevatedOrigin:undefined});
    setRegionEditing(false);m.resume();
  }
  function navigate(next: string) {
    setRegionEditing(false);m.home();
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
      cameraMode: preferences.values.cameraMode,
      w,
      h,
      c,
      club,
      player: player.trim() || "Owner",
      env,
      status: s,
      original: s.track,
      ...a,
      warnings: [...a.warnings, ...(c.dtl ? applyLivePose(c.dtl, dtlPose).warnings : [])],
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
      warnings: [...a.warnings, ...(updated.c.dtl ? applyLivePose(updated.c.dtl, dtlPose).warnings : [])],
      flight: a.launch ? flight(a.launch, env, updated.adjust) : null,
    });
  }
  function point(p: Point, i: number) {
    if(stage === "calibrate" && preferences.values.cameraMode === "dtl") return;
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
      m.nextBall(c);
    } else {
      scan(false);
      remember(accept ? shot : null);
      m.reset("ready", c);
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
      await preferences.flush();
      await clear();
      rows([]);
      weather(ambient);
      units(false);
      name(new Date().toISOString());
      pick("Driver");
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
            <button aria-label="Monitor" aria-current={tab==="monitor"?"page":undefined} onClick={resumeMonitor}>Monitor</button>
            <button aria-label="History" onClick={() => navigate("history")}>
              <Clock size={18} />
              <span>History</span>
            </button>
            <button title={stage==="tracking"||stage==="result"?"Finish the shot before changing settings":"Settings"} aria-label="Settings" aria-current={tab==="settings"?"page":undefined} disabled={stage==="tracking"||stage==="result"||saving} onClick={openSettings}>
              <Settings size={19} /><span>Settings</span>
            </button>
          </nav>
        </header>
        {(active || tab !== "monitor") && (
          <div className="row mb-4">
            <button onClick={tab==="settings"?resumeMonitor:()=>navigate("monitor")}>
              <ChevronLeft size={17} /> {tab==="settings"?"Back to monitor":"Home"}
            </button>
            <div className="eyebrow">
              {tab==="settings"?"Settings":active ? (demo ? "Demo · " : "Live · ") + stage : tab}
            </div>
          </div>
        )}
        {m.error && <section role="alert">{m.error}</section>}
        {!active && tab === "monitor" && !preferences.loaded && <p role="status">Loading saved preferences…</p>}
        {!active && tab === "monitor" && preferences.loaded && (
          <Welcome companion={()=>navigate("companion")}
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
          <Guide mode={preferences.values.cameraMode}
            done={(dont) => {
              hide(dont);
              void set("skip", dont).catch(storageError);
              unlockSound();
              page("monitor");
              m.start(false);
            }}
          />
        )}
        {tab === "settings" && <SettingsPage m={m} prefs={preferences} metric={metric}
          onMetric={v=>{units(v);prefs({metric:v,env,session});}} env={env}
          onEnvironment={env=>{weather(env);prefs({metric,session,env});}}
          onBack={resumeMonitor} onGuide={()=>{m.home();page("guide");}} onDelete={()=>void remove()}/>}
        {(tab==="companion" || (active && c.quick && !demo)) && <Companion key={tab==="companion"?"viewer":"host"} host={tab!=="companion"} m={m} metric={metric} shot={shot??last} apply={applySearchBox} blocked={regionEditing||scanning||tab!=="monitor"}/>}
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
        <div className={active && tab==="monitor" ? "layout" : "hidden"}>
          <div>
            {c.quick&&(stage==="ready"||stage==="armed"||(stage==="result"&&m.continuous))&&<section>
              <h2>Ball search area</h2>
              <div className="row">
                {!regionEditing?<button className="primary" onClick={()=>{m.pause();setRegionEditing(true);}}>Draw search box · Tap ball</button>:<button onClick={()=>{setRegionEditing(false);m.resume();}}>Cancel drawing</button>}
                <button onClick={()=>applySearchBox(DEFAULT_SEARCH_BOX)}>Default box</button>
                <button onClick={()=>applySearchBox(null)}>Search full frame</button>
              </div>
              <p>{regionEditing?"Processing is paused. Tap the ball or drag a box on the preview.":"The whole ball must fit inside the box. Drawing a box enables hands-free automatic arming. Ball movement withdraws the ready signal."}</p>
            </section>}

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
                className={demo || (shot && !m.continuous) ? "hidden" : "w-full h-full"}
                muted
                playsInline
                autoPlay
              />
              <canvas
                ref={m.canvas}
                className={demo || (shot && !m.continuous) ? "w-full h-full" : "hidden"}
                width="800"
                height="450"
              />
              {!scanning && active && stage !== "camera" && (
                <Overlay
                  {...{
                    w,
                    h,
                    c: !m.continuous && shot ? shot.c : c,
                    s: !m.continuous && shot ? shot.status : s,
                    debug,
                    mode: stage === "calibrate" ? "Tap" : mode,
                    onPoint: point,
                    replay: m.continuous ? 0 : replay,
                    adjust: shot?.adjust ?? 0,
                    dtlPose,
                  }}
                />
              )}
              <Guidance m={m} scanning={scanning} preferences={preferences.values} onSettings={openSettings} dtlPose={dtlPose} />
              {c.quick&&!scanning&&(stage==="ready"||stage==="armed"||(stage==="result"&&m.continuous))&&<SearchRegion key={regionEditing?"draw":"view"} box={c.searchBox} editing={regionEditing} ready={stage==="armed"&&s.present&&!s.ballMoving} onCommit={applySearchBox} />}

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
            {active && m.stalled && <section role="alert">No new camera frames are arriving. Processing is stalled, not live. <button onClick={m.refresh}>Restart frame processing</button></section>}
            {active && c.quick && (
              <p role="status" aria-live="off">
                {s.lastFrameTime===undefined?"Waiting for a fresh frame · ":"Live processing: "}{s.liveFrames ?? 0} frames · {s.detectionScans ?? 0} ball checks
                {s.lastFrameTime !== undefined && <> · video {(s.lastFrameTime / 1000).toFixed(1)} s</>}
                {stage === "tracking" ? " · tracking flight" : stage === "result" ? " · reviewing result" : " · " + (s.detectorMode==="track"?"locked tracking":s.detectorMode??"search")}
                {<> · hands-free {m.continuous?"on":"off"} · arm {m.armPending?"pending worker":stage==="armed"?(s.ballMoving?"movement checking":"acknowledged"):"not armed"}</>}
                {s.detectorMs !== undefined && <> · detector {s.detectorMs.toFixed(1)} ms · searches {s.fullSearches ?? 0} / local updates {s.localUpdates ?? 0}</>}
              </p>
            )}
            {active && c.quick && (stage === "ready" || stage === "armed" || (stage === "result" && m.continuous)) && <section><h2>Tripod position</h2><p>{c.view==="elevated"?"High tripod · looking down":"Low tripod · side view"}{!hasMountCalibration(c)?" · capture available; apply position in Settings for estimated metrics":" · configured"}</p><button onClick={openSettings}>Adjust position in Settings</button></section>}
            {active && c.quick && (stage === "ready" || stage === "armed" || (stage === "result" && m.continuous)) && (
              <section>
                <h2>
                  {!s.present
                    ? s.diagnostics?.candidateFound ? "Ball detected · confirming position…" : "Looking for your ball…"
                    : "Target · " + (c.sign === 1 ? "Right →" : "← Left")}
                </h2>
                <p>
                  {!s.present && !s.diagnostics?.candidateFound
                    ? "Place one whole ball inside the selected search box. Mount the phone on a tripod. Detection is automatic. Enable hands-free practice for automatic arming."
                    : "Ball position is detected automatically. Keep the phone on its tripod. Leave space in the direction of flight."}
                </p>
                {stage==="ready"&&s.present&&<button className="primary" disabled={!s.readyToArm||m.armPending||m.paused||m.stalled} onClick={m.arm}>Arm for swing</button>}
                <p>{m.armPending?"Ball tracked · waiting for worker arm acknowledgement":s.guidance}</p>
                {stage==="ready"&&s.present&&!m.continuous&&<p>Ball detected. Hands-free practice is off: tap Arm for swing, or enable hands-free in Settings.</p>}
                {stage==="armed"&&!hasMountCalibration(c)&&<p>Armed to capture ball motion. Estimated metrics stay unavailable until phone position is configured.</p>}
                {s.placementChange && <p role="status">Ball placement changed before swing. Address updated automatically.</p>}
                <p>Amber: observed ball movement before impact. Green: launch guides.</p>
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
                <PhotoCheck />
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
                      Camera placement: tripod required (not checked)
                    </p>

                    <p>
                      Consecutive detections:{" "}
                      {s.diagnostics.consecutiveDetections} / 2
                    </p>

                    <p>
                      Candidate / match score:{" "}
                      {s.diagnostics.candidateScore.toFixed(1)} / 20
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
            {active && (!shot || m.continuous) && (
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
                    {preferences.values.cameraMode === "dtl" && ["calibrate","ready","armed","tracking","result"].includes(stage)
                      ? <DtlSetup m={m} prefs={preferences} imu={imu} pose={dtlPose} manualTilt={manualTilt} onManualTiltChange={setManualTilt} />
                      : !(c.quick && c.x < 0) && <Controls {...{ m, marker, mark }} />}
                    {(["ready", "armed", "tracking"].includes(stage) || (stage === "result" && m.continuous)) &&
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
