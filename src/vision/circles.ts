import type { Frame } from "../types";
export type BallCircle = { x:number; y:number; diameter:number; score:number };
// Gradient-directed circle voting: contrast in any RGB channel contributes,
// so colour is never a user-selected filter. Verify radial boundaries after voting.
export function circles(f:Frame): BallCircle[] {
  const {w,h,pixels:p}=f, step=3, gw=Math.ceil(w/step), gh=Math.ceil(h/step);
  const edges:{x:number;y:number;u:number;v:number}[]=[];
  for(let y=2;y<h-2;y+=3) for(let x=2;x<w-2;x+=3) {
    let dx=0,dy=0,best=0;
    for(let c=0;c<3;c++) {
      const a=p[(y*w+x+2)*4+c]-p[(y*w+x-2)*4+c];
      const b=p[((y+2)*w+x)*4+c]-p[((y-2)*w+x)*4+c];
      const n=Math.hypot(a,b);
      if(n>best){best=n;dx=a;dy=b;}
    }
    if(best>=16) edges.push({x,y,u:dx/best,v:dy/best});
  }
  const proposals:BallCircle[]=[];
  const maxR=Math.min(120,Math.floor(Math.min(w,h)*.35));
  for(let r=3;r<=maxR;r+=Math.max(1,Math.round(r*.12))) {
    const votes=new Uint16Array(gw*gh);
    for(const e of edges) for(const sign of [-1,1]) {
      const x=Math.round((e.x+sign*r*e.u)/step),y=Math.round((e.y+sign*r*e.v)/step);
      if(x>=0&&x<gw&&y>=0&&y<gh) votes[y*gw+x]++;
    }
    const peaks:number[]=[];
    for(let i=0;i<votes.length;i++) if(votes[i]>=4){
      peaks.push(i); peaks.sort((a,b)=>votes[b]-votes[a]); if(peaks.length>8)peaks.pop();
    }
    for(const k of peaks) {
      const x=(k%gw)*step,y=Math.floor(k/gw)*step;
      if(x<r||y<r||x+r>=w||y+r>=h) continue; // Whole ball must be visible.
      let good=0,visible=0;
      for(let j=0;j<24;j++) {
        const a=j*Math.PI/12,u=Math.cos(a),v=Math.sin(a);
        const ix=Math.round(x+u*r*.78),iy=Math.round(y+v*r*.78);
        const ox=Math.round(x+u*r*1.18),oy=Math.round(y+v*r*1.18);
        if(ox<0||oy<0||ox>=w||oy>=h)continue;
        visible++;
        let d=0;
        for(let c=0;c<3;c++)d=Math.max(d,Math.abs(p[(iy*w+ix)*4+c]-p[(oy*w+ox)*4+c]));
        if(d>14)good++;
      }
      let aligned=0;
      if(visible>=18&&good/visible>=.625) for(let j=0;j<24;j++) {
        const a=j*Math.PI/12,u=Math.cos(a),v=Math.sin(a);
        let supported=false;
        for(const offset of [-1,0,1]) {
          const rr=r+offset*Math.max(1,r*.07),xx=Math.round(x+u*rr),yy=Math.round(y+v*rr);
          if(xx<1||yy<1||xx>=w-1||yy>=h-1)continue;
          for(let c=0;c<3;c++) {
            const dx=p[(yy*w+xx+1)*4+c]-p[(yy*w+xx-1)*4+c];
            const dy=p[((yy+1)*w+xx)*4+c]-p[((yy-1)*w+xx)*4+c];
            const mag=Math.hypot(dx,dy);
            if(mag>12&&Math.abs(dx*u+dy*v)/mag>.88)supported=true;
          }
        }
        if(supported)aligned++;
      }
      if(visible>=18&&good/visible>=.625&&aligned>=15)
        proposals.push({x,y,diameter:r*2,score:good/visible*16 + Math.min(4,votes[k]/Math.max(4,r*.5))});
    }
  }
  return proposals.sort((a,b)=>b.score-a.score).filter((a,i,all)=>
    !all.slice(0,i).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<Math.max(a.diameter,b.diameter)*.4)).slice(0,8);
}
