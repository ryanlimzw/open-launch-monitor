import { it,expect } from "vitest";
import { BallTracker,reducedFrame } from "../vision/ballTracker";
import { BallMotionGate } from "../tracking/ballMotion";
import { frameRegion,validSearchBox } from "../vision/region";
import { VisionProcessor } from "../workers/visionProcessor";
import { initial } from "../types";
import type { Frame } from "../types";
function scene(t=0,cx=90):Frame {
  const w=320,h=240,pixels=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const k=(y*w+x)*4,v=Math.hypot(x-cx,y-150)<12?210:Math.hypot(x-240,y-100)<20?250:55;
    pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;
  }
  return {w,h,pixels,t,audio:-Infinity,camera:"fixture"};
}
const left={x:.15,y:.4,w:.3,h:.4};
it("only acquires candidates within the box and reports original image coordinates",()=> {
  const tr=new BallTracker(),p=tr.observe(scene(),left).ball!;
  expect(p).toBeDefined();expect(Math.abs(p.x-90)).toBeLessThan(5);expect(Math.abs(p.y-150)).toBeLessThan(5);
  expect(tr.observe(scene(20),left).confirmed).toBe(true);
});
it("changing the box releases the old object and finds the ball in the new box",()=> {
  const tr=new BallTracker();tr.observe(scene(),left);tr.observe(scene(20),left);
  const right={x:.6,y:.2,w:.35,h:.5};
  const p=tr.observe(scene(40),right).ball!;
  expect(p).toBeDefined();expect(Math.abs(p.x-240)).toBeLessThan(5);
  expect(tr.observe(scene(60),right).confirmed).toBe(true);
});
it("uses normalized coordinates through resizing and rejects invalid boxes",()=> {
  expect(frameRegion({w:320,h:240},left)).toEqual({x:48,y:96,w:96,h:96});
  expect(frameRegion({w:640,h:480},left)).toEqual({x:96,y:192,w:192,h:192});
  const r=reducedFrame(scene(),left);expect(r.offsetX).toBe(48);expect(r.offsetY).toBe(96);
  expect(r.small.w).toBe(96);expect(r.small.h).toBe(96);
  expect(validSearchBox({...left,w:2})).toBe(false);expect(validSearchBox({...left,x:NaN})).toBe(false);
});
it("blocks readiness on ball drift and restores it after two quiet observations",()=> {
  const g=new BallMotionGate(),p={x:90,y:150,diameter:24};
  expect(g.update(p,0)).toBe(false);expect(g.update(p,20)).toBe(false);
  expect(g.update({...p,x:94},40)).toBe(true);
  expect(g.update({...p,x:94},60)).toBe(true);
  expect(g.update({...p,x:94},80)).toBe(false);
  // Small cumulative steps must still register movement.
  expect(g.update({...p,x:96},100)).toBe(false);
  expect(g.update({...p,x:98},120)).toBe(true);
});

it("the worker refuses arming while the detected ball moves and accepts it after settling",()=> {
  const p=new VisionProcessor(),cfg={...initial,quick:true,view:"level" as const,searchBox:left,x:90,y:150,diameter:24};
  p.process({kind:"setup",c:cfg});
  p.process({kind:"frame",frame:scene(0),revision:0});
  const moving=p.process({kind:"frame",frame:scene(20,94),revision:0})!;
  expect(moving.status.present).toBe(true);expect(moving.status.ballMoving).toBe(true);
  expect(moving.status.readyToArm).toBe(false);
  expect(p.process({kind:"arm",c:cfg,revision:0})!.accepted).toBe(false);
  p.process({kind:"frame",frame:scene(40,98),revision:0});
  p.process({kind:"frame",frame:scene(60,98),revision:0});
  p.process({kind:"address",c:{...cfg,x:98},revision:0});
  let settled=p.process({kind:"frame",frame:scene(80,98),revision:0})!;
  for(let t=100;t<=1080;t+=100) settled=p.process({kind:"frame",frame:scene(t,98),revision:0})!;
  expect(settled.status.ballMoving).toBe(false);
  expect(settled.status.readyToArm).toBe(false);
  expect(p.process({kind:"arm",c:{...cfg,x:98},revision:0})!.accepted).toBe(true);
});
it("does not mistake one coarse localization step for physical ball movement",()=> {
  const g=new BallMotionGate();
  for(let i=0;i<20;i++)expect(g.update({x:i%2?108:100,y:100,diameter:80},i*20)).toBe(false);
  expect(g.update({x:125,y:100,diameter:80},420)).toBe(true);
});
