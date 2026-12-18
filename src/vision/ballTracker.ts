import { frameRegion,circleInRegion } from "./region";
import type { Frame,NormalizedBox } from "../types";
import { circles, type BallCircle } from "./circles";
export const BALL_TRACKER = {
  searchWidth: 384, searchIntervalMs: 120, templateGrid: 10,
  minCorrelation: .76, lostGraceMs: 180,
};
type Template = { values: Float32Array; energy:number };
export type BallObservation = { ball?:BallCircle; confirmed:boolean; matches:number;
  mode:"search"|"track"|"lost"; reason:string; processingMs:number };
// One bounded, reduced-image search acquires an object. Subsequent frames use
// a local appearance template, not repeated global shape classification.
export class BallTracker {
  private template?:Template;
  private current?:BallCircle;
  private lastT=0;
  private vx=0; private vy=0;
  private matches=0;
  private missedAt?:number;
  private nextSearch=-Infinity;
  private dimensions="";
  private expectedDiameter?:number;
  searches=0; localUpdates=0;
  observe(f:Frame,box?:NormalizedBox|null,allowAcquire=true):BallObservation {
    const begin=performance.now();
    const result=(ball:BallCircle|undefined,mode:BallObservation["mode"],reason:string):BallObservation=>({
      ball,confirmed:!!ball&&this.matches>=2,matches:this.matches,mode,reason,processingMs:performance.now()-begin,
    });
    const bounds=frameRegion(f,box);
    const dimensions=f.w+"x"+f.h+":"+[bounds.x,bounds.y,bounds.w,bounds.h].join(",");
    if(this.dimensions!==dimensions) {this.template=undefined;this.current=undefined;this.matches=0;this.nextSearch=-Infinity;this.dimensions=dimensions;this.expectedDiameter=undefined;}
    if(this.current&&this.template) {
      if(f.t<=this.lastT)return result(this.current,"track","Waiting for a newer video frame");
      // A fresh appearance match is valid even on a slow device. Reset motion
      // prediction after gaps, not the evidence count (which otherwise stays at 1).
      if(f.t-this.lastT>500)this.vx=this.vy=0;
      this.localUpdates++;
      const dt=Math.max(.001,Math.min(.1,(f.t-this.lastT)/1000));
      const old=this.current, range=Math.max(5,old.diameter*.55), step=Math.max(1,Math.round(old.diameter*.1));
      const px=old.x+this.vx*dt,py=old.y+this.vy*dt;
      let best:BallCircle|undefined,bestScore=-Infinity;
      const scoreAt=(p:BallCircle)=> {
        if(!circleInRegion(p,bounds))return -Infinity;
        const sample=descriptor(f,p),ratio=sample.energy/Math.max(1,this.template!.energy);
        if(ratio<.35||ratio>2.8)return -Infinity;
        let dot=0;
        for(let i=0;i<sample.values.length;i++)dot+=sample.values[i]*this.template!.values[i];
        return dot/Math.max(1,Math.sqrt(sample.energy*this.template!.energy));
      };
      const consider=(p:BallCircle)=> {
        const corr=scoreAt(p);
        const value=corr-Math.abs(Math.log(p.diameter/old.diameter))*.1-Math.hypot(p.x-old.x,p.y-old.y)/range*.008;
        if(value>bestScore){bestScore=value;best={...p,score:Math.max(0,corr)*20};}
      };
      const offsets=[0];
      for(let d=step;d<=range;d+=step)offsets.push(d,-d);
      for(const size of [1,.94,1.06])for(const dy of offsets)for(const dx of offsets)
        consider({...old,x:Math.round(px+dx),y:Math.round(py+dy),diameter:old.diameter*size});
      // Refine the coarse grid before interpreting a centre change as motion.
      if(best) {
        const coarse=best as BallCircle,fineStep=Math.max(1,Math.round(step/4));
        for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)
          consider({...coarse,x:coarse.x+x*fineStep,y:coarse.y+y*fineStep});
        const fine=best as BallCircle;
        for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)consider({...fine,x:fine.x+x,y:fine.y+y});
      }
      const anchorScore=scoreAt(old);
      // Prefer an unchanged address when the improvement is below appearance noise.
      if(anchorScore>=BALL_TRACKER.minCorrelation&&anchorScore>=bestScore-.02) {
        best={...old,score:anchorScore*20};bestScore=anchorScore;
      }
      if(best&&bestScore>=BALL_TRACKER.minCorrelation) {
        this.vx=.5*this.vx+.5*(best.x-old.x)/dt;
        this.vy=.5*this.vy+.5*(best.y-old.y)/dt;
        this.current=best;this.lastT=f.t;this.missedAt=undefined;this.matches++;
        if(this.matches>=2)this.expectedDiameter=best.diameter;
        return result(best,"track","Following ball appearance locally");
      }
      this.missedAt??=f.t;
      this.vx=this.vy=0;
      if(f.t-this.missedAt<BALL_TRACKER.lostGraceMs)return result(undefined,"lost","Ball obscured or moved beyond local search; reacquiring");
      this.template=undefined;this.current=undefined;this.matches=0;this.nextSearch=-Infinity;
    }
    if(!allowAcquire)return result(undefined,"lost","Locked ball lost; checking departure before restarting acquisition");
    if(f.t<this.nextSearch)return result(undefined,"search","Searching the selected area at a bounded interval");
    this.nextSearch=f.t+BALL_TRACKER.searchIntervalMs;this.searches++;
    const {small,sx,sy,offsetX,offsetY}=reducedFrame(f,box);
    const list=circles(small);
    for(const candidate of list) {
      const p={...candidate,x:offsetX+candidate.x*sx,y:offsetY+candidate.y*sy,diameter:candidate.diameter*(sx+sy)/2};
      if(!circleInRegion(p,bounds))continue;
      if(this.expectedDiameter && (p.diameter<this.expectedDiameter*.55 || p.diameter>this.expectedDiameter*1.8))continue;
      const template=descriptor(f,p);
      if(template.energy/template.values.length<16)continue;
      this.current=p;this.template=template;this.matches=1;this.lastT=f.t;this.vx=this.vy=0;this.missedAt=undefined;
      return result(p,"search","Candidate shown immediately; checking next local match");
    }
    return result(undefined,"search","No round boundary found in the search area — check focus, contrast or occlusion");
  }
}
function descriptor(f:Frame,p:BallCircle):Template {
  const n=BALL_TRACKER.templateGrid,values=new Float32Array(n*n*3),means=[0,0,0];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const px=Math.max(0,Math.min(f.w-1,Math.round(p.x+(x/(n-1)-.5)*p.diameter*1.35)));
    const py=Math.max(0,Math.min(f.h-1,Math.round(p.y+(y/(n-1)-.5)*p.diameter*1.35)));
    for(let c=0;c<3;c++){const v=f.pixels[(py*f.w+px)*4+c];values[(y*n+x)*3+c]=v;means[c]+=v/(n*n);}
  }
  let energy=0;
  for(let i=0;i<values.length;i++){values[i]-=means[i%3];energy+=values[i]**2;}
  return {values,energy};
}
export function reducedFrame(f:Frame,box?:NormalizedBox|null) {
  const bounds=frameRegion(f,box);
  const scale=Math.min(1,BALL_TRACKER.searchWidth/Math.max(bounds.w,bounds.h));
  const w=Math.max(1,Math.round(bounds.w*scale)),h=Math.max(1,Math.round(bounds.h*scale));
  const pixels=new Uint8ClampedArray(w*h*4),sx=bounds.w/w,sy=bounds.h/h;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const a=bounds.x+Math.min(bounds.w-1,Math.floor((x+.25)*sx)),b=bounds.x+Math.min(bounds.w-1,Math.floor((x+.75)*sx));
    const u=bounds.y+Math.min(bounds.h-1,Math.floor((y+.25)*sy)),v=bounds.y+Math.min(bounds.h-1,Math.floor((y+.75)*sy));
    for(let c=0;c<3;c++)pixels[(y*w+x)*4+c]=(f.pixels[(u*f.w+a)*4+c]+f.pixels[(u*f.w+b)*4+c]+f.pixels[(v*f.w+a)*4+c]+f.pixels[(v*f.w+b)*4+c])/4;
    pixels[(y*w+x)*4+3]=255;
  }
  return {small:{...f,w,h,pixels},sx,sy,offsetX:bounds.x,offsetY:bounds.y};
}
