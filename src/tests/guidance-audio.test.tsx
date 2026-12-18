import { it,expect,vi } from "vitest";
import { act,create,type ReactTestRenderer } from "react-test-renderer";
import { Guidance } from "../components/Guidance";
import { blank,initial } from "../types";
import type { Monitor } from "../components/Controls";
import { DEFAULT_PREFERENCES } from "../settings/preferences";
const h=vi.hoisted(()=>({play:vi.fn()}));
vi.mock("../audio/cues",()=>({CueGate:class{armed=false;update(p:boolean,a:boolean){const r=p&&a&&!this.armed?["ready"]:[];this.armed=p&&a;return r;}},soundReady:()=>true,unlockSound:async()=>true,playCue:h.play}));
it("plays an accepted ready cue immediately, without a render-cancellable timer",async()=> {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);h.play.mockClear();let root:ReactTestRenderer;
  const m={stage:"armed",s:{...blank,present:true,phase:"armed"},c:{...initial,x:90,y:150,diameter:24},size:[320,240],stream:{current:null},paused:false,continuous:true,waiting:false,demo:true,warn:vi.fn()} as unknown as Monitor;
  try {
    await act(async()=>{root=create(<Guidance m={m} scanning={false} preferences={DEFAULT_PREFERENCES} onSettings={()=>{}}/>);});
    expect(h.play).toHaveBeenCalledWith("ready",DEFAULT_PREFERENCES.volume);
    await act(async()=>root!.update(<Guidance m={{...m,s:{...m.s,ballMoving:true}}} scanning={false} preferences={DEFAULT_PREFERENCES} onSettings={()=>{}}/>));
    expect(h.play).toHaveBeenCalledTimes(1);
  } finally {await act(async()=>root!.unmount());vi.unstubAllGlobals();}
});


it("retains auto illumination and guide geometry across scan misses and detection",async()=> {
  vi.useFakeTimers();vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const applyConstraints=vi.fn(async()=>{});
  const track={getCapabilities:()=>({torch:true}),getConstraints:()=>({}),applyConstraints};
  const m={stage:"ready",s:{...blank},c:{...initial,x:90,y:150,diameter:24},size:[320,240],stream:{current:{getVideoTracks:()=>[track]}},paused:false,continuous:true,waiting:true,demo:false,warn:vi.fn()} as unknown as Monitor;
  let root:ReactTestRenderer;
  try {
    await act(async()=>{root=create(<Guidance m={m} scanning={false} preferences={DEFAULT_PREFERENCES} onSettings={()=>{}}/>);});
    await act(async()=>{vi.advanceTimersByTime(600);});
    expect(applyConstraints).toHaveBeenLastCalledWith({advanced:[{torch:true}]});
    const guide=()=>root!.root.findAllByType("div").find(n=>n.props.style?.left)?.props.style;
    const geometry=guide();
    await act(async()=>root!.update(<Guidance m={{...m,stage:"armed",s:{...blank,present:true}}} scanning={false} preferences={DEFAULT_PREFERENCES} onSettings={()=>{}}/>));
    await act(async()=>{vi.advanceTimersByTime(2000);});
    expect(guide()).toEqual(geometry);
    expect(applyConstraints).toHaveBeenCalledTimes(1);
    await act(async()=>root!.update(<Guidance m={{...m,paused:true}} scanning={false} preferences={DEFAULT_PREFERENCES} onSettings={()=>{}}/>));
    expect(applyConstraints).toHaveBeenLastCalledWith({advanced:[{torch:false}]});
  } finally {await act(async()=>root!.unmount());vi.useRealTimers();vi.unstubAllGlobals();}
});
