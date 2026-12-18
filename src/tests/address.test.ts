import { circles } from "../vision/circles";
import { describe, it, expect } from "vitest";
import { locate } from "../vision/address";
import { Detector } from "../vision/detector";
import { initial, type Frame } from "../types";
function scene(x = 160, y = 110): Frame {
  const w = 320, h = 240, pixels = new Uint8ClampedArray(w * h * 4);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const k = (b * w + a) * 4;
    const inside = Math.hypot(a-x,b-y) < 14;
    const ink = inside && Math.abs(a-x)<2 && Math.abs(b-y)<7;
    const v = inside ? (ink ? 25 : 155 + (y-b)*4) : 65;
    pixels[k]=pixels[k+1]=pixels[k+2]=v; pixels[k+3]=255;
  }
  return { w, h, pixels, t: 0, audio: -10000, camera: "test" };
}
const c = { ...initial, quick: true };
describe("shaded and marked address balls", () => {
  it("recognises a shaded ball with a dark printed centre", () => {
    const ball = locate(scene(),c).ball;
    expect(ball).toBeDefined();
    expect(Math.abs(ball!.x-160)).toBeLessThan(5);
  });
  it("searches above the old lower-only boundary", () => {
    expect(locate(scene(160,65), c).ball).toBeDefined();
  });
  it("rejects a featureless empty frame", () => {
    const f=scene(); f.pixels.fill(65);
    expect(locate(f, c).ball).toBeUndefined();
  });
  it("confirms automatic candidates across multiple frames", () => {
    const d = new Detector(c);
    for(let i=0;i<20;i++) d.process({ ...scene(),t:i*20 });
    expect(d.s.found).toBeDefined();
  });
});


it.each([[25,25],[290,30],[160,210]])("finds a ball at %i,%i without a tap",(x,y)=> {
  expect(locate(scene(x,y),c).ball).toBeDefined();
});
it("arms without a camera stability gate and reacquires a relocated ball",()=> {
  const d=new Detector(c);
  for(let i=0;i<20;i++)d.process({...scene(),t:i*20});
  expect(d.s.found).toBeDefined();
  d.s.stable=false;
  const cfg={...c,...d.s.found};
  d.arm(cfg);
  expect(d.s.phase).toBe("armed");
  const next=new Detector(cfg), empty=scene(); empty.pixels.fill(65);
  for(let i=0;i<5;i++)next.process({...empty,t:i*20});
  expect(next.s.present).toBe(false);
  for(let i=5;i<30;i++)next.process({...scene(60,60),t:i*20});
  expect(next.s.found?.x).toBeCloseTo(60,-1);
});

it("gradient voting locates a shaded and printed ball",()=> {
  const hits=circles(scene());
  expect(hits.some(p=>Math.hypot(p.x-160,p.y-110)<6)).toBe(true);
});
it("background movement does not block automatic ball acquisition",()=> {
  const d=new Detector(c);
  for(let i=0;i<20;i++) {
    const f=scene();
    for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++) if(Math.hypot(x-160,y-110)>30) {
      const k=(y*f.w+x)*4;
      const v=((x*7+y*13+i*37)%120);
      f.pixels[k]=f.pixels[k+1]=f.pixels[k+2]=v;
    }
    d.process({...f,t:i*20});
  }
  expect(d.s.stable).toBe(false);
  expect(d.s.found).toBeDefined();
});
