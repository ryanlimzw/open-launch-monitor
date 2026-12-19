import type { MonitorPreferences } from "../settings/preferences";
import { useEffect, useRef, useState } from "react";
import { radius } from "../vision/address";
import type { Monitor } from "./Controls";
import { CueGate, playCue, soundReady, unlockSound } from "../audio/cues";
import { applyLivePose, dtlBadgeLabel } from "../calibration/dtl";
import type { DtlPose, DtlPoseStatus } from "../types";
export { unlockSound } from "../audio/cues";
export function Guidance({ m, scanning, preferences, onSettings, dtlPose }: { m: Monitor; scanning: boolean; preferences:MonitorPreferences; onSettings:()=>void; dtlPose?: DtlPose & { imuStatus: DtlPoseStatus } }) {
  const {
    stage,
    s,
    c,
    size: [w, h],
  } = m;
  const [error, fail] = useState(false);
  const audio=preferences.detectionSound||preferences.readySound;
  const track = m.stream.current?.getVideoTracks()[0];
  const capable = (
    track?.getCapabilities?.() as
      (MediaTrackCapabilities & { torch?: boolean }) | undefined
  )?.torch;
  const armed = !m.paused && !m.stalled && stage === "armed" && s.present && !s.ballMoving,
    ready = stage === "ready",
    aligned = ready && s.present;
  const cameraActive=(["camera","calibrate","ready","armed","tracking"].includes(stage)||(stage==="result"&&m.continuous))&&!m.paused;
  const [illuminate, light] = useState(false);
  // Once auto light helps acquisition, retain that exposure through the session.
  // Turning it off on detection can lose the template and repeatedly flash it on.
  const desired = cameraActive&&!error&&!scanning&&(preferences.light==="on" || (preferences.light==="auto"&&(illuminate||((ready||stage==="armed")&&!s.present))));
  useEffect(() => {
    const timer = setTimeout(() => light(desired), preferences.light==="auto" ? (desired ? 500 : 1200) : 0);
    return () => clearTimeout(timer);
  }, [desired,preferences.light]);
  const mode = illuminate && cameraActive && preferences.light!=="off" && !error && !scanning ? "on" : "off";
  const active = useRef(false);
  useEffect(()=>fail(false),[track,preferences.light]);
  useEffect(() => {
    if (!track || !capable || (!active.current && mode === "off")) return;
    let disposed = false;
    const set = (on: boolean) => {
      active.current = on;
      track
        .applyConstraints({
          ...track.getConstraints(),
          advanced: [
            ...(track.getConstraints().advanced ?? []).filter(
              (rule) => !("torch" in rule),
            ),
            { torch: on } as MediaTrackConstraintSet,
          ],
        })
        .catch(() => {
          if (!disposed) {
            fail(true);
            m.warn("Camera light control was rejected. Try Off in Settings or use ambient lighting.");

          }
        });
    };
    set(mode !== "off");
    return () => { disposed = true; };
  }, [track, capable, mode]);
  useEffect(() => () => {
    if (track && active.current) void track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {});
    active.current = false;
  }, [track]);
  const cues=useRef(new CueGate());
  const audioUnlocked=soundReady();
  useEffect(() => {
    if(m.paused||!audio||!audioUnlocked||preferences.volume===0||scanning){cues.current=new CueGate();return;}
    const events=cues.current.update(s.present,stage==="armed"&&!s.ballMoving,performance.now());
    // Play immediately: render changes must not cancel an already-consumed cue.
    if(events.includes("ready")&&preferences.readySound)playCue("ready",preferences.volume);
    else if(events.includes("detected")&&preferences.detectionSound)playCue("detected",preferences.volume);
  },[s.present,s.ballMoving,stage,audio,audioUnlocked,scanning,m.paused,preferences.detectionSound,preferences.readySound,preferences.volume]);
  if (!ready && stage!=="armed" && stage !== "tracking" && !(stage === "result" && m.continuous) && !(stage === "calibrate" && preferences.cameraMode === "dtl" && c.dtl)) return null;
  const liveDtl = c.dtl && dtlPose ? applyLivePose(c.dtl, dtlPose) : c.dtl;

  const r = radius(c);
  return (
    <>
      <div className={"aim " + (armed ? "locked" : "") + (c.searchBox&&!scanning?" roi-set":"")} aria-hidden="true">
        {scanning ? (
          <div className="scanbox" />
        ) : (
          <div
            style={{
              left: (c.x < 0) ? ((c.searchBox?.x??0)+(c.searchBox?.w??1)/2)*100+"%" : (c.x / w) * 100 + "%",
              top: (c.x < 0) ? ((c.searchBox?.y??0)+(c.searchBox?.h??1)/2)*100+"%" : (c.y / h) * 100 + "%",
              width: (c.x < 0) ? (c.searchBox?.w??1)*100+"%" : (r * 200) / w + "%",
              height: (c.x < 0) ? (c.searchBox?.h??1)*100+"%" : (r * 200) / h + "%",
            }}
          />
        )}
      </div>
      <div className="signals">
        {liveDtl ? <><strong role="status" className={"dtl-badge " + liveDtl.badge}>{dtlBadgeLabel(liveDtl.badge)} · {liveDtl.badgeReason}</strong><small>{liveDtl.warnings.join(" ")}</small></> : <strong role="status">
          {scanning
            ? "Scan club"
            : m.stalled ? "Camera stalled" : m.paused ? "Paused" : m.armPending ? "Arming…" : aligned && !m.continuous && s.readyToArm ? "Ball detected · tap Arm for swing" : armed
              ? "● Armed · Ready to hit"
              : stage === "result"
                ? "Saving shot"
                : stage === "tracking"
                ? "Tracking"
                : s.guidance ||
                  (!s.present
                    ? "Looking for a ball"
                    : m.waiting
                      ? "Ball aligned"
                      : "Ball aligned · Tap Arm")}
        </strong>}
        {(ready || stage === "armed") && !scanning && <>
          <small>{!preferences.readySound?"Ready sound is off":preferences.volume===0?"App sound volume is muted":!audioUnlocked?"Audio locked · enable/test sound in Settings":"Ready sound enabled"}</small>
          <button onClick={onSettings}>Sound and light settings</button>
        </>}

      </div>
    </>
  );
}
