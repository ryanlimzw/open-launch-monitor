import type { Calibration, Point } from "../types";
export type AddressObservation = Point & { t:number; diameter:number };
export const ADDRESS_TRACKING = {
  historyMs: 2000,
  maxGapMs: 250,
  maxPoints: 40,
  // Image-space heuristics, in visible ball diameters per second.
  repositionMeanSpeed: 8,
  repositionStepSpeed: 12,
};
export class AddressTracker {
  history: AddressObservation[] = [];
  update(ball: (Point & {diameter:number}) | undefined,t:number,c:Calibration) {
    this.history=this.history.filter(v=>t-v.t<=ADDRESS_TRACKING.historyMs);
    if(!ball)return false;
    const p={...ball,t};
    const prev=this.history.at(-1);
    if(prev && t<=prev.t)return false;
    if(prev && t-prev.t>ADDRESS_TRACKING.maxGapMs)this.history=[];
    this.history.push(p);
    this.history=this.history.filter(v=>t-v.t<=ADDRESS_TRACKING.historyMs).slice(-ADDRESS_TRACKING.maxPoints);
    const recent=this.history.filter(v=>t-v.t<=120);
    if(c.x<0||!prev||recent.length<3)return false;
    const first=recent[0],dt=(t-prev.t)/1000,total=(t-first.t)/1000;
    if(dt<=0||total<.04||dt>.25)return false;
    const d=Math.max(6,c.diameter);
    const step=Math.hypot(p.x-prev.x,p.y-prev.y)/dt/d;
    const speed=Math.hypot(p.x-first.x,p.y-first.y)/total/d;
    return Math.hypot(p.x-c.x,p.y-c.y)>Math.max(4,d*.2) &&
      Math.abs(p.diameter-c.diameter)<d*.4 &&
      step<=ADDRESS_TRACKING.repositionStepSpeed && speed<=ADDRESS_TRACKING.repositionMeanSpeed;
  }
}
