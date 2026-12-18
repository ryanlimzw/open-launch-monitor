import { useEffect,useState } from "react";
import type { Conditions } from "../types";
import type { usePreferences,MountSettings } from "../settings/usePreferences";
import { mountGeometry } from "../calibration/mount";
import { unlockSound,playCue,type Cue } from "../audio/cues";
import { Environment,type Monitor } from "./Controls";
import { PhotoCheck } from "./PhotoCheck";
import { CAMERA_MODE_LABELS,type CameraMode } from "../camera/mode";
export function SettingsPage({m,prefs,metric,onMetric,env,onEnvironment,onBack,onGuide,onDelete}:{
  m:Monitor;prefs:ReturnType<typeof usePreferences>;metric:boolean;onMetric:(v:boolean)=>void;
  env:Conditions;onEnvironment:(e:Conditions)=>void;onBack:()=>void;onGuide:()=>void;onDelete:()=>void;
}) {
  const p=prefs.values;
  const [view,setView]=useState(prefs.mount.view),[height,setHeight]=useState(String(prefs.mount.height)),[distance,setDistance]=useState(String(prefs.mount.groundDistance));
  const [audioStatus,setAudioStatus]=useState("Use media volume on your phone. The sound test does not mean the monitor is armed.");
  const [positionStatus,setPositionStatus]=useState("");
  useEffect(()=>{setView(prefs.mount.view);setHeight(String(prefs.mount.height));setDistance(String(prefs.mount.groundDistance));},[prefs.mount]);
  const draft:MountSettings={view,height:Number(height),groundDistance:Number(distance),mountConfirmed:true};
  const geometry=mountGeometry({...m.c,...draft});
  const track=m.stream.current?.getVideoTracks()[0];
  const torch=(track?.getCapabilities?.() as (MediaTrackCapabilities&{torch?:boolean})|undefined)?.torch;
  async function test(cue:Cue) {
    if(await unlockSound()){playCue(cue,p.volume);setAudioStatus("Test played. If silent, turn up media volume and check device audio output.");}
    else setAudioStatus("Audio could not be enabled. Tap the test again in Safari or Chrome and check browser audio permissions.");
  }
  return <div className="settings-page">
    <div className="row"><h1>Settings</h1><button onClick={onBack}>Back to monitor</button></div>
    <p>{m.stage!=="welcome"?"Shot processing is paused while Settings is open. Your camera session is retained.":"Choose your preferences before starting the camera."} Changes are saved on this device.</p>
    <p role="status">{prefs.error||(!prefs.loaded?"Loading preferences…":prefs.saving?"Saving…":"Preferences saved locally")}</p>
    <fieldset disabled={!prefs.loaded}>
    <div className="settings-grid">
      <section>
        <h2>Camera mode</h2>
        <label>Capture view<select value={p.cameraMode} onChange={e=>prefs.update({cameraMode:e.target.value as CameraMode})}>
          <option value="side-on">{CAMERA_MODE_LABELS["side-on"]}</option><option value="dtl">{CAMERA_MODE_LABELS.dtl}</option>
        </select></label>
        <p>{p.cameraMode === "dtl" ? "Portrait DTL is intended for range bays with limited lateral room." : "Side-On is the standard landscape view for open areas and home nets."}</p>
      </section>
      <section>
        <h2>Sounds</h2>
        <label className="setting-toggle"><input type="checkbox" checked={p.detectionSound} onChange={e=>prefs.update({detectionSound:e.target.checked})}/>Ball detected · short tone</label>
        <label className="setting-toggle"><input type="checkbox" checked={p.readySound} onChange={e=>prefs.update({readySound:e.target.checked})}/>Ready to swing · double tone</label>
        <label>App sound volume · {Math.round(p.volume*100)}%<input type="range" min="0" max="100" value={Math.round(p.volume*100)} onChange={e=>prefs.update({volume:Number(e.target.value)/100})}/></label>
        <div className="row"><button disabled={p.volume===0} onClick={()=>void test("detected")}>Test detection tone</button><button disabled={p.volume===0} onClick={()=>void test("ready")}>Enable / test ready sound</button></div>
        <p role="status">{p.volume===0?"App sounds are muted at 0% volume.":audioStatus}</p>
      </section>
      <section>
        <h2>Camera light</h2>
        <label>Torch mode<select value={p.light} onChange={e=>prefs.update({light:e.target.value as typeof p.light})}>
          <option value="auto">Automatic · light while searching</option><option value="on">Always on while monitoring</option><option value="off">Off</option>
        </select></label>
        <p>{!track?"Start the camera to check torch support.":torch?"This camera reports torch support.":"Torch unavailable on this camera or browser. The preference is kept for supported cameras."}</p>
        <p>Automatic light follows ball searching with a short delay to prevent flicker. It is off during flight tracking. The light is off while Settings is open.</p>
      </section>
      <section>
        <h2>Timing</h2>
        <label>Rolling-shutter readout duration (ms)<input type="number" min="0" step="0.1" value={p.rollingShutterMs} onChange={e=>{
          const value=Number(e.target.value);
          if(Number.isFinite(value)&&value>=0)prefs.update({rollingShutterMs:value});
        }}/></label>
        <p>Leave at 0 when the camera does not report a readout duration. This setting is persisted locally and is used by timing-aware processing.</p>
      </section>
      <section>
        <h2>Phone position</h2>
        <label>Tripod view<select value={view} onChange={e=>{setView(e.target.value as typeof view);setPositionStatus("Position changes not applied yet.");}}>
          <option value="elevated">High tripod · camera looking down</option><option value="level">Low tripod · near-level side view</option>
        </select></label>
        {view==="elevated"&&<>
          <label>Lens height above hitting surface (cm)<input type="number" min="10" max="1000" value={height} onChange={e=>{setHeight(e.target.value);setPositionStatus("Position changes not applied yet.");}}/></label>
          <label>Horizontal ground distance to ball (cm)<input type="number" min="1" max="10000" value={distance} onChange={e=>{setDistance(e.target.value);setPositionStatus("Position changes not applied yet.");}}/></label>
          <p>Measure distance along the floor from directly below the lens to the ball. Aim the rear camera at the ball near the preview centre.</p>
          {geometry.valid&&<p>Approximate downward viewing angle: {geometry.pitch.toFixed(0)}°.</p>}
          {geometry.valid&&geometry.pitch>=65&&<p role="alert">Tracking is available, but this view is too steep for launch and flight metrics. Those values will be withheld.</p>}
        </>}
        <p>Use landscape, looking across the target line. Reapply if the mount moves; no position setup is needed between shots.</p>
        <button className="primary" disabled={view==="elevated"&&(!height||!distance||!geometry.valid)} onClick={()=>{
          void prefs.updateMount(draft);
          if(m.stage!=="welcome"&&!m.demo)m.reset("ready",{...m.c,...draft,quick:true,ends:[],x:-1,y:-1,diameter:0,elevatedOrigin:undefined});
          setPositionStatus(m.demo?"Position saved for the next live Quick Start. Demo keeps its synthetic calibration.":"Tripod position applied. Return to Monitor to resume detection.");
        }}>Apply tripod position</button>
        <p role="status">{positionStatus||"Your saved position will be used for Quick Start."}</p>
      </section>
      <section>
        <h2>Practice and display</h2>
        <label className="setting-toggle"><input type="checkbox" checked={p.handsFree} onChange={e=>{prefs.update({handsFree:e.target.checked});m.setContinuous(e.target.checked);}}/>Hands-free practice by default</label>
        <p>Automatically arm after ball confirmation, save valid shots and search for the next ball. Use Draw search box on the Monitor preview to limit detection. That box is saved with these preferences.</p>
        <label>Units<select value={metric?"metric":"imperial"} onChange={e=>onMetric(e.target.value==="metric")}><option value="metric">Metric</option><option value="imperial">Imperial</option></select></label>
        <label className="setting-toggle"><input type="checkbox" checked={p.diagnostics} onChange={e=>prefs.update({diagnostics:e.target.checked})}/>Show developer diagnostics and scores</label>
        {track&&<p>Camera: {m.settings.width??"?"} × {m.settings.height??"?"} · {m.settings.frameRate?.toFixed(1)??"?"} fps reported</p>}
        <button onClick={onGuide}>Open setup guide</button>
      </section>
    </div>
    <details><summary>Flight conditions</summary><section><Environment env={env} on={onEnvironment}/><p>Wind is relative to the target. Firmness affects modelled roll only.</p></section></details>
    <details><summary>Check ball detection using a photo</summary><PhotoCheck/></details>
    <section><h2>Privacy and local data</h2><p>Camera, microphone, photos and shot processing stay on this device. No uploads or telemetry.</p><button className="danger" onClick={onDelete}>Delete all local data</button></section>
    </fieldset>
  </div>;
}
