import type { Calibration } from "../types";
// Median tile residual ignores local activity (golfer, club, ball) and uniform
// exposure changes. Broad scene changes still invalidate camera stability.
export function cameraMotion(a: Uint8Array, b: Uint8Array | undefined, w: number, h: number, c: Calibration) {
  if (!b || b.length !== a.length) return 0;
  const errors: number[] = [];
  for(let ty=0;ty<5;ty++) for(let tx=0;tx<7;tx++) {
    const values: number[]=[];
    for(let j=1;j<=6;j++) for(let i=1;i<=6;i++) {
      const x=Math.floor((tx+i/7)*w/7), y=Math.floor((ty+j/7)*h/5);
      if(c.x>=0 && Math.hypot(x-c.x,y-c.y)<Math.max(30,c.diameter)) continue;
      values.push(a[y*w+x]-b[y*w+x]);
    }
    if(values.length<12) continue;
    const mean=values.reduce((s,v)=>s+v,0)/values.length;
    errors.push(values.reduce((s,v)=>s+Math.abs(v-mean),0)/values.length);
  }
  errors.sort((a,b)=>a-b);
  return errors.length ? errors[Math.floor(errors.length/2)]/255 : 0;
}
export function addressPatch(g: Uint8Array,w:number,c:Calibration) {
  const patch: number[]=[];
  for(let y=0;y<20;y++) for(let x=0;x<20;x++) {
    const px=Math.round(c.x+(x/19-.5)*c.diameter*1.3);
    const py=Math.round(c.y+(y/19-.5)*c.diameter*1.3);
    patch.push(g[py*w+px]);
  }
  const mean=patch.reduce((s,v)=>s+v,0)/patch.length;
  return patch.map(v=>v-mean);
}
export function patchMatches(a:number[],b:number[]) {
  const power=(v:number[])=>Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length);
  const base=power(b), now=power(a);
  // A low-texture selection cannot reliably distinguish a ball from empty ground.
  if(base<8 || now<base*.45 || now>base*2) return false;
  return Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0)/a.length)<Math.max(12,base*.65);
}
