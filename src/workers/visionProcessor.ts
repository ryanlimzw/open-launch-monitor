import { Detector } from "../vision/detector";
import type { Message,FrameReply } from "../types";
export class VisionProcessor {
  private detector?:Detector;
  private frames=0;private scans=0;private lastFrameTime?:number;
  process(m:Message):FrameReply|undefined {
    if(m.kind==="setup") {
      const previous=this.detector;
      this.detector=new Detector(m.c);
      if(previous?.s.found&&m.c.quick&&Math.hypot(previous.s.found.x-m.c.x,previous.s.found.y-m.c.y)<1) {
        this.detector.addressTracker=previous.addressTracker;
        this.detector.ballTracker=previous.ballTracker;
        this.detector.ballMotion=previous.ballMotion;
        this.detector.s.placementChange=previous.s.placementChange;
      }
      return;
    }
    const detector=this.detector;
    if(!detector)return;
    if(m.kind==="address") {detector.c=m.c;detector.s.found=undefined;return;}
    if(m.kind==="arm") {
      const accepted=detector.arm(m.c);
      if(!accepted){detector.s.phase="waiting";detector.s.readyToArm=false;detector.s.guidance="Ball is no longer confirmed; reacquiring before arming";}
      return {kind:"arm",revision:m.revision??0,accepted,status:{...detector.s,liveFrames:this.frames,detectionScans:this.scans,lastFrameTime:this.lastFrameTime}};
    }
    if(m.kind!=="frame")return;
    const before=detector.scans,status=detector.process(m.frame);
    this.scans+=detector.scans-before;this.lastFrameTime=m.frame.t;
    return {kind:"frame",revision:m.revision,status:{...status,liveFrames:++this.frames,detectionScans:this.scans,lastFrameTime:m.frame.t}};
  }
}
