import { it, expect, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { blank, initial } from "../types";
import { DEFAULT_PREFERENCES } from "../settings/preferences";
import App from "../App";
const h=vi.hoisted(()=>({monitor:{} as any,save:vi.fn()}));
vi.mock("../camera/useMonitor",()=>({useMonitor:()=>h.monitor}));
vi.mock("../settings/usePreferences",()=>({usePreferences:()=>({values:DEFAULT_PREFERENCES,update:vi.fn()})}));
vi.mock("../storage/database",()=>({get:async()=>undefined,set:async()=>{},all:async()=>[],save:h.save,clear:async()=>{}}));
vi.mock("../tracking/measurement",()=>({measure:()=>({launch:{speed:10,angle:20,direction:null},confidence:80,warnings:[]})}));
vi.mock("../physics/flight",()=>({flight:()=>null}));
vi.mock("../components/Overlay",()=>({Overlay:()=>null}));
vi.mock("../components/Guidance",()=>({Guidance:()=>null,unlockSound:()=>{}}));
vi.mock("../components/ClubPicker",()=>({ClubPicker:()=>null}));
vi.mock("../components/Results",()=>({Results:()=>null,History:()=>null}));
it("keeps live video and player controls mounted while a hands-free shot saves",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let finishSave!:()=>void;
  h.save.mockImplementation(()=>new Promise<void>(resolve=>{finishSave=resolve;}));
  h.monitor={stage:"ready",s:{...blank,present:true},c:{...initial,x:90,y:150,diameter:24},size:[320,240],demo:false,continuous:true,waiting:true,settings:{},devices:[],seq:{current:1},stream:{current:{getVideoTracks:()=>[{readyState:"live",muted:false}]}},video:{current:null},canvas:{current:null},nextBall:vi.fn(),warn:vi.fn()};
  let root:ReactTestRenderer;
  try {
    await act(async()=>{root=create(<App/>);});
    const video=root!.root.findByType("video");
    const player=root!.root.findByProps({list:"players"});
    h.monitor={...h.monitor,stage:"result",s:{...h.monitor.s,phase:"result"}};
    await act(async()=>root!.update(<App/>));
    expect(h.save).toHaveBeenCalledOnce();
    expect(root!.root.findByType("video")).toBe(video);
    expect(video.props.className).toBe("w-full h-full");
    expect(root!.root.findByProps({list:"players"})).toBe(player);
    expect(video.parent!.findByType("canvas").props.className).toBe("hidden");
    await act(async()=>finishSave());
    expect(h.monitor.nextBall).toHaveBeenCalledOnce();
  } finally {await act(async()=>root!.unmount());vi.unstubAllGlobals();}
});
