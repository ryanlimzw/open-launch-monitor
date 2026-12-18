import { it, expect } from "vitest";
import { AddressTracker } from "../tracking/address";
import { Detector } from "../vision/detector";
import { initial, type Frame } from "../types";
const cfg={...initial,quick:true,x:90,y:150,diameter:24};
function frame(t:number,x=90):Frame {
  const w=320,h=240,pixels=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let a=0;a<w;a++) {
    const k=(y*w+a)*4,v=Math.hypot(a-x,y-150)<12?220:55;
    pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;
  }
  return {w,h,pixels,t,audio:-10000,camera:"fixture"};
}
it("uses elapsed timestamps to separate slow repositioning from a fast departure",()=> {
  const slow=new AddressTracker(),fast=new AddressTracker();
  for(const t of [0,20,40,60]) {
    slow.update({x:90,y:150,diameter:24},t,cfg);
    fast.update({x:90,y:150,diameter:24},t,cfg);
  }
  slow.update({x:92,y:150,diameter:24},80,cfg);
  slow.update({x:94,y:150,diameter:24},100,cfg);
  expect(slow.update({x:96,y:150,diameter:24},120,cfg)).toBe(true);
  expect(fast.update({x:130,y:150,diameter:24},80,cfg)).toBe(false);
});
it("does not infer a movement path across an occlusion or time reversal",()=> {
  const tr=new AddressTracker();
  tr.update({x:90,y:150,diameter:24},0,cfg);
  tr.update(undefined,100,cfg);
  expect(tr.update({x:150,y:150,diameter:24},600,cfg)).toBe(false);
  expect(tr.history).toHaveLength(1);
  expect(tr.update({x:160,y:150,diameter:24},500,cfg)).toBe(false);
});
it("tracks slow movement after arming, disarms, and reports a new address without a shot",()=> {
  const d=new Detector(cfg);
  for(let i=0;i<20;i++)d.process(frame(i*20));
  d.arm(cfg);
  expect(d.s.phase).toBe("armed");
  for(let i=0;i<8;i++) {
    d.process(frame(400+i*20,90+(i+1)*2));
    if(d.s.placementChange)break;
  }
  expect(d.s.placementChange).toBeDefined();
  expect(d.s.phase).toBe("waiting");
  expect(d.s.found!.x).toBeGreaterThan(cfg.x+4);
  expect(d.s.addressTrack!.length).toBeGreaterThan(3);
  expect(d.s.impact).toBeNull();
  expect(d.s.track).toHaveLength(0);
});
it("keeps a stationary armed ball through small localization jitter",()=> {
  const d=new Detector(cfg);
  for(let i=0;i<60;i++) d.process(frame(i*20,90+(i%2?1:0)));
  d.arm(cfg);
  for(let i=0;i<20;i++) d.process(frame(1300+i*20,90+(i%2?1:0)));
  expect(d.s.phase).toBe("armed");
  expect(d.s.guidance).not.toContain("Searching continuously");
});
it("expires the old placement trail after the ball has been missing",()=> {
  const tr=new AddressTracker();
  tr.update({x:90,y:150,diameter:24},0,cfg);
  tr.update(undefined,2500,cfg);
  expect(tr.history).toHaveLength(0);
});
