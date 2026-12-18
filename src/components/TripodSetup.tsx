import type { Monitor } from "./Controls";
import { hasMountCalibration, mountGeometry } from "../calibration/mount";
import { set } from "../storage/database";
export function TripodSetup({m}:{m:Monitor}) {
  const {c}=m,g=mountGeometry(c);
  const edit=(patch:Partial<typeof c>)=>m.reset("ready",{...c,...patch,mountConfirmed:false,elevatedOrigin:undefined});
  return <details open={!c.mountConfirmed}><summary>Tripod position · {c.view==="elevated"?"high / looking down":"low / side view"}</summary><section>
    <h2>Tripod camera position</h2>
    <label>Camera view<select value={c.view??"level"} onChange={e=>edit({view:e.target.value as "level"|"elevated",height:c.height||150,groundDistance:c.groundDistance||100})}>
      <option value="elevated">High tripod · looking down</option><option value="level">Low tripod · near-level side view</option>
    </select></label>
    {c.view==="elevated"&&<>
      <p>Use landscape. Aim down at the ball near the centre of the preview, across the target line. The ball should launch left or right on screen.</p>
      <div className="fields">
        <label>Lens height above hitting surface (cm)<input type="number" min="10" max="1000" value={c.height} onChange={e=>edit({height:Number(e.target.value)})} /></label>
        <label>Horizontal ground distance to ball (cm)<input type="number" min="1" max="10000" value={c.groundDistance??100} onChange={e=>edit({groundDistance:Number(e.target.value)})} /></label>
      </div>
      <p>Ground distance is measured along the floor from directly below the lens to the ball, not along the tilted camera sight line.</p>
      {g.valid&&<p>Approximate downward viewing angle: {g.pitch.toFixed(0)}°.</p>}
      {g.valid&&g.pitch>=65&&<p role="alert">Tracking is available, but this view is too steep for reliable launch-plane reconstruction. Launch speed, angle and flight metrics will be withheld.</p>}
      <p>Estimates assume the shot stays in a vertical plane along the target line. Horizontal launch direction and spin remain unavailable.</p>
    </>}
    <button className="primary" disabled={c.view==="elevated"&&!g.valid} onClick={async()=>{
      const cfg={...c,mountConfirmed:true,elevatedOrigin:c.view==="elevated"&&c.x>=0&&c.diameter>=6?{x:c.x,y:c.y,diameter:c.diameter}:undefined};
      try{await set("mount",{view:cfg.view,height:cfg.height,groundDistance:cfg.groundDistance,mountConfirmed:true});}
      catch{m.warn("Tripod position applies to this session but could not be saved.");}
      m.nextBall(cfg);
    }}>{hasMountCalibration(c)&&c.mountConfirmed?"Save / reapply tripod position":"Apply tripod position"}</button>
    {!hasMountCalibration(c)&&<p>Enter your actual dimensions and apply once for estimated metrics. A visible ball is anchored automatically. Reapply if the tripod moves; no setup is needed between shots.</p>}
  </section></details>;
}
