import { useRef,useState } from "react";
import type { NormalizedBox,Point } from "../types";
export function SearchRegion({box,editing,ready=false,onCommit}:{box?:NormalizedBox|null;editing:boolean;ready?:boolean;onCommit:(b:NormalizedBox)=>void}) {
  const start=useRef<Point|null>(null),[draft,setDraft]=useState<NormalizedBox|null>(null),[error,setError]=useState("");
  const shown=editing?(draft??box):box;
  const point=(e:React.PointerEvent<HTMLDivElement>)=>{const r=e.currentTarget.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};};
  const region=(a:Point,b:Point)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
  return <div className="search-region" aria-label={editing?"Drag to draw the ball search box":"Ball search region"}
    style={{pointerEvents:editing?"auto":"none",touchAction:editing?"none":"auto"}}
    onPointerDown={e=>{if(!editing||e.isPrimary===false)return;start.current=point(e);setDraft(null);setError("");e.currentTarget.setPointerCapture(e.pointerId);}}
    onPointerMove={e=>{if(editing&&start.current)setDraft(region(start.current,point(e)));}}
    onPointerUp={e=>{if(!editing||e.isPrimary===false||!start.current)return;const b=region(start.current,point(e));start.current=null;const r=e.currentTarget.getBoundingClientRect();
      if(b.w*r.width<9&&b.h*r.height<9){
        const {x,y}=point(e),w=Math.min(.65,Math.max(.22,.32*r.height/r.width)),h=Math.min(.65,Math.max(.22,.32*r.width/r.height));
        setDraft(null);onCommit({x:Math.max(0,Math.min(1-w,x-w/2)),y:Math.max(0,Math.min(1-h,y-h/2)),w,h});return;
      }
      if(b.w*r.width<24||b.h*r.height<24){setError("Draw a larger box with room around the whole ball.");return;}
      setDraft(null);onCommit(b);
    }} onPointerCancel={()=>{start.current=null;setDraft(null);}}>
    {shown&&<div className={"search-region-box "+(editing?"editing":ready?"region-ready":"")} style={{left:shown.x*100+"%",top:shown.y*100+"%",width:shown.w*100+"%",height:shown.h*100+"%"}}><span>{editing?"Draw search box":ready?"Armed · search area":"Ball search area"}</span></div>}
    {editing&&<p className="region-help" role="status">{error||"Tap the ball or drag around the search area."}</p>}
  </div>;
}
