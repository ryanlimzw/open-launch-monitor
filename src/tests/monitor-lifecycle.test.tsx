import { VisionProcessor } from "../workers/visionProcessor";
import { afterEach,beforeEach,it,expect,vi } from "vitest";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { useMonitor } from "../camera/useMonitor";
import { blank,type Frame,type Message,type FrameReply } from "../types";
import { DEFAULT_PREFERENCES } from "../settings/preferences";
const h=vi.hoisted(()=>({captures:[] as {send:(f:Frame,n:number)=>boolean;canRead:()=>boolean;cancel:ReturnType<typeof vi.fn>}[],open:vi.fn(),stop:vi.fn()}));
vi.mock("../camera/capture",()=>({open:h.open,microphone:vi.fn(),capture:vi.fn((_v,send,_age,canRead)=>{
  const cancel=vi.fn();h.captures.push({send,canRead,cancel});return cancel;
})}));
vi.mock("../storage/database",()=>({get:vi.fn(async()=>undefined),set:vi.fn(async()=>{})}));
class FakeWorker {
  static instances:FakeWorker[]=[];
  onmessage:((event:MessageEvent<FrameReply>)=>void)|null=null;
  onerror:(()=>void)|null=null;
  messages:Message[]=[];terminate=vi.fn();
  real=false;processor=new VisionProcessor();
  constructor(){FakeWorker.instances.push(this);}
  postMessage(m:Message){
    this.messages.push(m);
    if(this.real){const reply=this.processor.process(m);if(reply)queueMicrotask(()=>this.onmessage?.({data:reply} as MessageEvent<FrameReply>));}
  }
  acknowledge(accepted:boolean) {
    const arm=this.messages.filter(m=>m.kind==="arm").at(-1)! as Extract<Message,{kind:"setup"|"arm"|"address"}>;
    this.onmessage?.({data:{kind:"arm",revision:arm.revision!,accepted,status:{...blank,present:accepted,phase:accepted?"armed":"waiting"}}} as MessageEvent<FrameReply>);
  }
  emit(status:FrameReply["status"]) {
    const frame=this.messages.filter(m=>m.kind==="frame").at(-1)! as Extract<Message,{kind:"frame"}>;
    this.onmessage?.({data:{revision:frame.revision,status}} as MessageEvent<FrameReply>);
  }
}
let api:ReturnType<typeof useMonitor>,root:ReactTestRenderer;
function Harness(){api=useMonitor(DEFAULT_PREFERENCES);return null;}
const sample=(t:number):Frame=>({w:320,h:240,pixels:new Uint8ClampedArray(320*240*4),t,audio:-Infinity,camera:"fixture"});
beforeEach(async()=> {
  h.captures=[];FakeWorker.instances=[];h.stop.mockClear();h.open.mockReset();
  const track={stop:h.stop,getSettings:()=>({width:320,height:240,frameRate:60,deviceId:"primary"}),readyState:"live"};
  h.open.mockResolvedValue({getTracks:()=>[track],getVideoTracks:()=>[track]});
  vi.stubGlobal("Worker",FakeWorker);
  vi.stubGlobal("document",{hidden:false,addEventListener:vi.fn(),removeEventListener:vi.fn()});
  vi.stubGlobal("navigator",{mediaDevices:{enumerateDevices:async()=>[]}});
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  await act(async()=>{root=create(<Harness/>);});
  api.video.current={id:"primary",videoWidth:320,videoHeight:240,play:vi.fn(async()=>{}),srcObject:null} as unknown as HTMLVideoElement;
  api.canvas.current={width:800} as HTMLCanvasElement;
  await act(async()=>{await api.start(false,undefined,true);});
});
afterEach(async()=>{await act(async()=>root.unmount());vi.unstubAllGlobals();});
async function reply(t:number,status:Partial<FrameReply["status"]>) {
  await act(async()=>{
    expect(h.captures.at(-1)!.send(sample(t),0)).toBe(true);
    FakeWorker.instances.at(-1)!.emit({...blank,...status});
  });
}
it("arms the real monitor hook after ball confirmation even while metric geometry is incomplete",async()=> {
  expect(api.c.mountConfirmed).toBe(false);
  await reply(1000,{present:true,readyToArm:true,found:{x:90,y:150,diameter:24},liveFrames:2,lastFrameTime:1000});
  expect(api.c.x).toBe(90);expect(api.armPending).toBe(true);
  await reply(1020,{present:true,readyToArm:true,diameter:24,liveFrames:3,lastFrameTime:1020});
  expect(api.stage).toBe("ready");expect(api.armPending).toBe(true);
  expect(FakeWorker.instances.at(-1)!.messages.filter(m=>m.kind==="arm")).toHaveLength(1);
  await act(async()=>FakeWorker.instances.at(-1)!.acknowledge(true));
  expect(api.stage).toBe("armed");expect(api.armPending).toBe(false);
});
it("returning from Settings resets counters, recreates capture and worker, and ignores old worker replies",async()=> {
  await reply(1000,{present:false,liveFrames:40,lastFrameTime:1000});
  expect(api.s.liveFrames).toBe(40);
  const old=FakeWorker.instances.at(-1)!,oldCapture=h.captures.at(-1)!;
  await act(async()=>api.pause());
  expect(oldCapture.canRead()).toBe(false);
  await act(async()=>api.resume());
  expect(old.terminate).toHaveBeenCalled();expect(oldCapture.cancel).toHaveBeenCalled();
  expect(h.open).toHaveBeenCalledTimes(1);expect(h.stop).not.toHaveBeenCalled();
  expect(api.s.liveFrames).toBeUndefined();expect(api.paused).toBe(false);
  expect(h.captures.at(-1)).not.toBe(oldCapture);
  await act(async()=>old.emit({...blank,liveFrames:999,lastFrameTime:9999}));
  expect(api.s.liveFrames).toBeUndefined();
  await reply(5000,{present:false,liveFrames:1,lastFrameTime:5000});
  expect(api.s.liveFrames).toBe(1);expect(api.s.lastFrameTime).toBe(5000);
});
it("reports a stalled clock, tries recovery once, and only clears the alert after a new frame reply",async()=> {
  const clock=vi.spyOn(performance,"now").mockReturnValue(performance.now()+3000);
  try {
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,600));});
    expect(api.stalled).toBe(true);
    expect(FakeWorker.instances).toHaveLength(2);
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,600));});
    expect(FakeWorker.instances).toHaveLength(2);
    expect(api.s.liveFrames).toBeUndefined();
    await reply(6000,{liveFrames:1,lastFrameTime:6000});
    expect(api.stalled).toBe(false);expect(api.s.liveFrames).toBe(1);
  } finally {clock.mockRestore();}
});

it.each([20,750])("low side mode reaches worker-acknowledged armed state with %i ms between frames",async(interval)=> {
  const worker=FakeWorker.instances.at(-1)!;worker.real=true;
  await act(async()=>api.reset("ready",{...api.c,view:"level",x:90,y:150,diameter:24}));
  expect(api.waiting).toBe(false);expect(api.continuous).toBe(true);
  const setups=worker.messages.filter(m=>m.kind==="setup").length;
  const count=interval===20?55:5;
  for(let n=0;n<count;n++)await act(async()=>{
    const f=sample(1000+n*interval);
    for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++) {
      const k=(y*f.w+x)*4,v=Math.hypot(x-90,y-150)<12?220:55;
      f.pixels[k]=f.pixels[k+1]=f.pixels[k+2]=v;f.pixels[k+3]=255;
    }
    expect(h.captures.at(-1)!.send(f,0)).toBe(true);
  });
  expect(api.stage).toBe("armed");expect(api.s.phase).toBe("armed");
  expect(api.armPending).toBe(false);
  expect(worker.messages.filter(m=>m.kind==="setup")).toHaveLength(setups);
  expect(worker.messages.filter(m=>m.kind==="arm")).toHaveLength(1);
});
it("the worker refuses an arm command without a currently confirmed ball",()=> {
  const processor=new VisionProcessor();
  processor.process({kind:"setup",c:{...api.c,view:"level",x:90,y:150,diameter:24}});
  const ack=processor.process({kind:"arm",c:{...api.c,view:"level",x:90,y:150,diameter:24},revision:7})!;
  expect(ack.kind).toBe("arm");expect(ack.revision).toBe(7);
  expect(ack.accepted).toBe(false);expect(ack.status.phase).toBe("waiting");
  expect(ack.status.guidance).toContain("reacquiring");
});
it("keeps manual arming available after a hands-free reset", async()=>{
  await act(async()=>api.setContinuous(false));
  await act(async()=>api.nextBall());
  await reply(1000,{present:true,readyToArm:true,found:{x:90,y:150,diameter:24}});
  expect(api.waiting).toBe(false);
  expect(api.armPending).toBe(true);
  await act(async()=>api.arm());
  await act(async()=>FakeWorker.instances.at(-1)!.acknowledge(true));
  expect(api.stage).toBe("armed");
});
