import type { Frame,NormalizedBox } from "../types";
export const DEFAULT_SEARCH_BOX:NormalizedBox={x:.2,y:.3,w:.6,h:.6};
export function validSearchBox(v:unknown):v is NormalizedBox {
  const b=v as NormalizedBox|undefined;
  return !!b&&[b.x,b.y,b.w,b.h].every(Number.isFinite)&&b.x>=0&&b.y>=0&&b.w>0&&b.h>0&&b.x+b.w<=1.00001&&b.y+b.h<=1.00001;
}
export function frameRegion(f:Pick<Frame,"w"|"h">,b?:NormalizedBox|null) {
  if(!b)return {x:0,y:0,w:f.w,h:f.h};
  const x=Math.max(0,Math.min(f.w-1,Math.floor(b.x*f.w))),y=Math.max(0,Math.min(f.h-1,Math.floor(b.y*f.h)));
  return {x,y,w:Math.max(1,Math.min(f.w-x,Math.ceil((b.x+b.w)*f.w)-x)),h:Math.max(1,Math.min(f.h-y,Math.ceil((b.y+b.h)*f.h)-y))};
}
export function circleInRegion(p:{x:number;y:number;diameter:number},b:{x:number;y:number;w:number;h:number}) {
  const r=p.diameter/2;
  return p.x-r>=b.x&&p.y-r>=b.y&&p.x+r<=b.x+b.w&&p.y+r<=b.y+b.h;
}
