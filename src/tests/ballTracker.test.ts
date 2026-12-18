import { VisionProcessor } from "../workers/visionProcessor";
import { initial } from "../types";
import { it, expect } from "vitest";
import { BallTracker } from "../vision/ballTracker";
import type { Frame } from "../types";
function fixture(t=0,cx=240,present=true,r=42):Frame {
  const w=640,h=480,pixels=new Uint8ClampedArray(w*h*4),cy=250;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const k=(y*w+x)*4;
    const stripe=Math.abs(y-x*.3-180)<2?-15:0;
    let rgb=[130+stripe,145+stripe,120+stripe];
    if(y<95&&x>350)rgb=[35,40,40];
    if(y>350&&x>380&&x%28<19&&y%24<14)rgb=[160,165,155];
    const dx=x-cx,dy=y-cy;
    if(present&&Math.hypot(dx,dy)<r) {
      const shade=195-dy*.7+12*Math.sin(dx*.8)*Math.cos(dy*.8);
      rgb=[shade,shade+1,shade];
      if(dx>-10&&dx<-5&&Math.abs(dy)<20)rgb=[50,50,45];
    }
    for(let c=0;c<3;c++)pixels[k+c]=rgb[c];pixels[k+3]=255;
  }
  return {w,h,pixels,t,audio:-Infinity,camera:"fixture"};
}
it("acquires a shaded marked ball on similar coloured ground, then confirms by local appearance",()=> {
  const tr=new BallTracker();
  const first=tr.observe(fixture());
  expect(first.ball).toBeDefined();
  expect(Math.hypot(first.ball!.x-240,first.ball!.y-250)).toBeLessThan(12);
  expect(first.confirmed).toBe(false);
  expect(tr.observe(fixture(20)).confirmed).toBe(true);
  expect(tr.searches).toBe(1);
});
it("tracks placement movement without repeating full-frame classification",()=> {
  const tr=new BallTracker();
  tr.observe(fixture());
  let last=tr.observe(fixture(20));
  for(let i=2;i<15;i++)last=tr.observe(fixture(i*20,240+i));
  expect(last.confirmed).toBe(true);
  expect(last.ball!.x).toBeGreaterThan(248);
  expect(tr.searches).toBe(1);
  expect(tr.localUpdates).toBe(14);
});
it("clears a lost object and reacquires elsewhere without indefinite candidate confirmation",()=> {
  const tr=new BallTracker();
  tr.observe(fixture());tr.observe(fixture(20));
  expect(tr.observe(fixture(40,240,false)).ball).toBeUndefined();
  tr.observe(fixture(250,240,false));
  const found=tr.observe(fixture(400,130));
  expect(found.ball).toBeDefined();
  expect(Math.abs(found.ball!.x-130)).toBeLessThan(12);
  expect(tr.observe(fixture(420,130)).confirmed).toBe(true);
});
it("does not confirm using duplicate timestamps",()=> {
  const tr=new BallTracker();tr.observe(fixture());
  expect(tr.observe(fixture()).confirmed).toBe(false);
});

it("handles a larger close ball without a colour selector",()=> {
  const tr=new BallTracker();
  const first=tr.observe(fixture(0,240,true,76));
  expect(first.ball).toBeDefined();
  expect(Math.hypot(first.ball!.x-240,first.ball!.y-250)).toBeLessThan(15);
  expect(tr.observe(fixture(20,240,true,76)).confirmed).toBe(true);
});
it("keeps full-resolution coordinates in portrait frames",()=> {
  function portrait(t:number) {
    const f=fixture(t), pixels=new Uint8ClampedArray(f.pixels.length);
    for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++)for(let c=0;c<4;c++)
      pixels[(x*f.h+f.h-1-y)*4+c]=f.pixels[(y*f.w+x)*4+c];
    return {...f,w:f.h,h:f.w,pixels};
  }
  const tr=new BallTracker(),p=tr.observe(portrait(0)).ball!;
  expect(Math.hypot(p.x-229,p.y-240)).toBeLessThan(15);
  expect(tr.observe(portrait(20)).confirmed).toBe(true);
});

it("keeps an armed stationary ball ready through small camera texture noise without reacquiring",()=> {
  const processor=new VisionProcessor();
  let cfg={...initial,quick:true,view:"level" as const,searchBox:{x:.2,y:.3,w:.4,h:.4}};
  const noisy=(t:number)=>{
    const f=fixture(t);
    for(let i=0;i<f.pixels.length;i+=4)for(let c=0;c<3;c++)f.pixels[i+c]+=((i*13+t*7)%9)-4;
    return f;
  };
  processor.process({kind:"setup",c:cfg});
  processor.process({kind:"frame",frame:noisy(0),revision:0});
  const found=processor.process({kind:"frame",frame:noisy(20),revision:0})!;
  for(let t=120;t<=1120;t+=100) processor.process({kind:"frame",frame:noisy(t),revision:0});
  const ready=processor.process({kind:"frame",frame:noisy(1140),revision:0})!;
  expect(ready.status.readyToArm).toBe(true);
  cfg={...cfg,...ready.status.found};
  processor.process({kind:"address",c:cfg,revision:0});
  expect(processor.process({kind:"arm",c:cfg,revision:0})!.accepted).toBe(true);
  for(let n=2;n<16;n++) {
    const r=processor.process({kind:"frame",frame:noisy(n*20),revision:0})!;
    expect(r.status.phase).toBe("armed");expect(r.status.present).toBe(true);
    expect(r.status.ballMoving).toBe(false);expect(r.status.fullSearches).toBe(1);
  }
});


it("confirms a fresh local match even when processing frames takes over 500 ms",()=> {
  const tr=new BallTracker();
  expect(tr.observe(fixture(0)).confirmed).toBe(false);
  expect(tr.observe(fixture(750)).confirmed).toBe(true);
  expect(tr.observe(fixture(1500)).confirmed).toBe(true);
  expect(tr.searches).toBe(1);
  // Missing visual evidence must still revoke confirmation immediately.
  expect(tr.observe(fixture(2250,240,false)).confirmed).toBe(false);
});
