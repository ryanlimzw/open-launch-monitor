import { useEffect, useRef, useState } from "react";
import { initial, type FrameReply } from "../types";
export function PhotoCheck() {
  const canvas=useRef<HTMLCanvasElement>(null),worker=useRef<Worker|null>(null),sequence=useRef(0);
  const [message,setMessage]=useState("Check a photo locally using the same detection worker. A still photo tests candidate detection, not tracking or shot metrics.");
  useEffect(()=>()=>{sequence.current++;worker.current?.terminate();},[]);
  async function check(file:File) {
    const revision=++sequence.current;
    worker.current?.terminate();
    const url=URL.createObjectURL(file);
    try {
      setMessage("Decoding photo locally…");
      const img=new Image();img.src=url;await img.decode();
      if(revision!==sequence.current||!canvas.current)return;
      const scale=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
      const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
      canvas.current.width=w;canvas.current.height=h;
      const ctx=canvas.current.getContext("2d")!;ctx.drawImage(img,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h).data;
      const task=new Worker(new URL("../workers/vision.worker.ts",import.meta.url),{type:"module"});
      worker.current=task;setMessage("Searching photo…");
      task.onmessage=({data}:{data:FrameReply})=> {
        if(revision!==sequence.current)return;
        const ball=data.status.addressBall;
        if(ball) {
          ctx.strokeStyle="#ffc477";ctx.lineWidth=Math.max(2,w/300);
          ctx.beginPath();ctx.arc(ball.x,ball.y,ball.diameter/2,0,Math.PI*2);ctx.stroke();
        }
        setMessage((ball?"Round candidate found (amber circle). Check that it is the ball.":"No candidate found in this photo.")+" Detector time: "+(data.status.detectorMs??0).toFixed(1)+" ms. Still-image result only; no launch metrics.");
        task.terminate();
      };
      task.onerror=()=>{if(revision===sequence.current)setMessage("Photo processing failed.");task.terminate();};
      task.postMessage({kind:"setup",c:{...initial,quick:true}});
      task.postMessage({kind:"frame",revision,frame:{w,h,pixels,t:0,audio:-Infinity,camera:"local-photo"}},[pixels.buffer]);
    } catch {if(revision===sequence.current)setMessage("Could not decode this photo. Try JPEG or PNG.");}
    finally{URL.revokeObjectURL(url);}
  }
  return <section>
    <h3>Local photo check</h3>
    <label>Choose a ball photo<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)void check(f);}} /></label>
    <p role="status">{message}</p>
    <canvas ref={canvas} style={{width:"100%",height:"auto",maxHeight:"65vh",objectFit:"contain"}} aria-label="Local photo detection result" />
  </section>;
}
