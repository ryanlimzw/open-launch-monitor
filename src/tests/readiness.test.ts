import { it, expect } from "vitest";
import { cameraMotion, addressPatch, patchMatches } from "../vision/readiness";
import { initial } from "../types";
const w=320,h=240;
function frame(ball=true,offset=0) {
  return Uint8Array.from({length:w*h},(_,i)=> {
    const x=i%w,y=Math.floor(i/w);
    return (ball && Math.hypot(x-160,y-120)<15 ? 200 : 40+((x*13+y*7)%60))+offset;
  });
}
const c={...initial,x:160,y:120,diameter:30};
it("ignores uniform exposure changes and local golfer motion",()=> {
  const a=frame(), b=frame(true,20);
  expect(cameraMotion(a,b,w,h,c)).toBeLessThan(.01);
  for(let y=0;y<h;y++)for(let x=0;x<70;x++)b[y*w+x]=220;
  expect(cameraMotion(a,b,w,h,c)).toBeLessThan(.055);
});
it("detects a broad shift of textured camera background",()=> {
  const a=frame(), b=Uint8Array.from(a,(_,i)=>a[(i+3)%a.length]);
  expect(cameraMotion(a,b,w,h,c)).toBeGreaterThan(.055);
});
it("matches a returned ball despite exposure shift, rejects empty patch",()=> {
  const profile=addressPatch(frame(),w,c);
  expect(patchMatches(addressPatch(frame(true,20),w,c),profile)).toBe(true);
  expect(patchMatches(addressPatch(frame(false),w,c),profile)).toBe(false);
});
it("does not claim presence from a featureless selected area",()=> {
  expect(patchMatches(Array(400).fill(0),Array(400).fill(0))).toBe(false);
});
