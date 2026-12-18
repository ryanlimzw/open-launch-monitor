import { it,expect,vi } from "vitest";
import { capture } from "../camera/capture";
it("falls back when video callbacks stall, deduplicates media timestamps, and cancels both schedulers",()=> {
  let animation:FrameRequestCallback=()=>{},native:VideoFrameRequestCallback=()=>{},now=0,id=0;
  const cancelNative=vi.fn(),cancelAnimation=vi.fn();
  vi.spyOn(performance,"now").mockImplementation(()=>now);
  vi.stubGlobal("requestAnimationFrame",(cb:FrameRequestCallback)=>{animation=cb;return ++id;});
  vi.stubGlobal("cancelAnimationFrame",cancelAnimation);
  vi.stubGlobal("document",{createElement:()=>({width:0,height:0,getContext:()=>({drawImage:vi.fn(),getImageData:()=>({data:new Uint8ClampedArray(16)})})})});
  const video={currentTime:1,readyState:2,videoWidth:2,videoHeight:2,id:"fixture",
    requestVideoFrameCallback:(cb:VideoFrameRequestCallback)=>{native=cb;return ++id;},cancelVideoFrameCallback:cancelNative} as unknown as HTMLVideoElement;
  const send=vi.fn(()=>true);
  try {
    const stop=capture(video,send,()=>Infinity,()=>true);
    expect(send.mock.calls).toHaveLength(1);
    video.currentTime=1.1;now=300;animation(now);
    expect(send.mock.calls).toHaveLength(2);
    native(now,{mediaTime:1.1,presentedFrames:1,expectedDisplayTime:now} as VideoFrameCallbackMetadata);
    expect(send.mock.calls).toHaveLength(2);
    video.currentTime=1.12;now=320;animation(now);
    expect(send.mock.calls).toHaveLength(2);
    native(now,{mediaTime:1.12,presentedFrames:2,expectedDisplayTime:now} as VideoFrameCallbackMetadata);
    expect(send.mock.calls).toHaveLength(3);
    expect((send.mock.calls[2] as unknown as [ {t:number} ])[0].t).toBe(1120);
    stop();expect(cancelNative).toHaveBeenCalled();expect(cancelAnimation).toHaveBeenCalled();
    video.currentTime=2;now=1000;animation(now);native(now,{mediaTime:2} as VideoFrameCallbackMetadata);
    expect(send.mock.calls).toHaveLength(3);
  } finally {vi.unstubAllGlobals();vi.restoreAllMocks();}
});
it("keeps processing mobile callbacks when mediaTime stays at zero",()=> {
  let native:VideoFrameRequestCallback=()=>{},id=0,now=100;
  vi.spyOn(performance,"now").mockImplementation(()=>now);
  vi.stubGlobal("requestAnimationFrame",()=>++id);
  vi.stubGlobal("cancelAnimationFrame",vi.fn());
  vi.stubGlobal("document",{createElement:()=>({width:0,height:0,getContext:()=>({drawImage:vi.fn(),getImageData:()=>({data:new Uint8ClampedArray(16)})})})});
  const video={currentTime:0,readyState:2,videoWidth:2,videoHeight:2,id:"fixture",requestVideoFrameCallback:(cb:VideoFrameRequestCallback)=>{native=cb;return ++id;},cancelVideoFrameCallback:vi.fn()} as unknown as HTMLVideoElement;
  const send=vi.fn(()=>true);
  try { const stop=capture(video,send,()=>Infinity,()=>true); now+=1; native(now,{mediaTime:0,presentedFrames:1,expectedDisplayTime:now} as VideoFrameCallbackMetadata); now+=16; native(now,{mediaTime:0,presentedFrames:2,expectedDisplayTime:now} as VideoFrameCallbackMetadata); expect(send).toHaveBeenCalledTimes(3); expect((send.mock.calls[2] as unknown as [{t:number}])[0].t).toBe(117); stop(); }
  finally { vi.unstubAllGlobals();vi.restoreAllMocks(); }
});
