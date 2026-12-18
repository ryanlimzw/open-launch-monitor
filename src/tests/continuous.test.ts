import { it, expect, vi } from "vitest";
import { initial, type Frame, type FrameReply, type Message } from "../types";
function frame(t:number,x=90,y=150,present=true):Frame {
  const w=320,h=240,pixels=new Uint8ClampedArray(w*h*4);
  for(let b=0;b<h;b++)for(let a=0;a<w;a++) {
    const k=(b*w+a)*4, v=present&&Math.hypot(a-x,b-y)<12?220:55;
    pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;
  }
  return {w,h,pixels,t,audio:-10000,camera:"fixture"};
}
it("keeps scanning through arm, removal, invalid launch and reacquisition, with live counters across setup",async()=> {
  const replies:FrameReply[]=[];
  const endpoint={onmessage:undefined as undefined|((event:MessageEvent<Message>)=>void),postMessage:(r:FrameReply)=>replies.push(structuredClone(r))};
  vi.stubGlobal("self",endpoint);
  try {
    await import("../workers/vision.worker");
    const send=(data:Message)=>endpoint.onmessage!({data} as MessageEvent<Message>);
    let t=0;
    const feed=(n:number,present=true,x=90)=> {for(let i=0;i<n;i++){t+=20;send({kind:"frame",revision:0,frame:frame(t,x,150,present)});}};
    const c={...initial,quick:true,view:"elevated" as const,height:150,groundDistance:100,mountConfirmed:false};
    send({kind:"setup",c}); feed(20);
    const found=replies.at(-1)!.status.found!;
    expect(found).toBeDefined();
    const cfg={...c,...found};
    send({kind:"setup",c:cfg});feed(20);
    send({kind:"arm",c:cfg});
    const scans=replies.at(-1)!.status.detectionScans!;
    feed(15);
    expect(replies.at(-1)!.status.phase).toBe("armed");
    expect(replies.at(-1)!.status.detectionScans).toBe(scans+15);
    feed(60,false);
    expect(replies.at(-1)!.status.phase).toBe("waiting");
    expect(replies.at(-1)!.status.present).toBe(false);
    expect(replies.at(-1)!.status.track).toHaveLength(0);
    feed(20,true,220);
    expect(replies.at(-1)!.status.found!.x).toBeCloseTo(220,-1);
    expect(replies.at(-1)!.status.liveFrames).toBe(135);
    expect(replies.at(-1)!.status.lastFrameTime).toBe(t);
  } finally {vi.unstubAllGlobals();}
});
