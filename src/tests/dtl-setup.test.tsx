import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {DtlSetup} from "../components/DtlSetup";
import {Guidance} from "../components/Guidance";
import {blank,initial,type DtlCalibration} from "../types";
import type {Monitor} from "../components/Controls";
import {DEFAULT_PREFERENCES} from "../settings/preferences";
vi.mock("../audio/cues",()=>({CueGate:class{armed=false;update(){return [];}},soundReady:()=>false,unlockSound:async()=>true,playCue:vi.fn()}));
const dtlCalibration=(overrides:Partial<DtlCalibration>={}):DtlCalibration=>({
  profile:"portrait-9x16-1x",lensHeightCm:150,distanceM:2.5,scalePxPerM:508.5,ballDiameterPx:21.7,
  origin:{x:54,y:150},frame:{width:108,height:192},targetHeadingDeg:180,yawRad:0,pitchRad:0,rollRad:0,
  imuStatus:"assumed",refs:{origin:{x:54,y:150},targetEnd:{x:54,y:54}},badge:"check",
  badgeReason:"Tilt sensors unavailable or permission denied. Assuming a level phone; leveling is unverified.",
  warnings:[],
  ...overrides,
});
const prefs={values:{...DEFAULT_PREFERENCES,dtlLensHeightCm:150},update:vi.fn()} as never;
const monitor=(stage:string,extra:Partial<Monitor>={})=>({
  stage,c:{...initial,x:54,y:150,diameter:21.7,dtl:dtlCalibration()},
  s:{...blank,found:{x:54,y:150,diameter:21.7}},
  size:[108,192],armPending:false,paused:false,stalled:false,continuous:false,waiting:false,
  stream:{current:null},warn:vi.fn(),reset:vi.fn(),arm:vi.fn(),setContinuous:vi.fn(),
  ...extra,
}) as unknown as Monitor;
describe("DtlSetup distance guidance",()=>{it("renders lens height and no-ball guidance",async()=>{vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);let root:ReactTestRenderer;const prefs={values:{...DEFAULT_PREFERENCES,dtlLensHeightCm:150},update:vi.fn()} as never;const m={stage:"calibrate",c:{...initial,x:-1},s:{...blank,found:null,diameter:0},size:[1080,1920],armPending:false,paused:false,stalled:false,continuous:false,warn:vi.fn(),reset:vi.fn(),arm:vi.fn(),setContinuous:vi.fn()} as unknown as Monitor;const imu={status:"unsupported",request:vi.fn()} as never;try{await act(async()=>{root=create(<DtlSetup m={m} prefs={prefs} imu={imu}/>);});const text=root!.toJSON();const flat=JSON.stringify(text);expect(flat).toContain("Lens height above hitting surface (cm)");expect(flat).toContain("Measure straight up from the hitting surface to the centre of the lens.");expect(flat).toContain("Phone distance");expect(flat).toContain("No ball detected. Reposition the ball and retry.");expect(root!.root.findAllByProps({type:"range"})).toHaveLength(0);}finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}});});
describe("DtlSetup manual tilt fallback",()=>{
 it("shows manual pitch and roll inputs only when the IMU is not live and reports edits",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  const onManualTiltChange=vi.fn();
  const imu={status:"unsupported",request:vi.fn()} as never;
  const manualTilt={pitchDeg:0,rollDeg:0,active:false};
  try{
   await act(async()=>{root=create(<DtlSetup m={monitor("calibrate")} prefs={prefs} imu={imu} manualTilt={manualTilt} onManualTiltChange={onManualTiltChange}/>);});
   const flat=JSON.stringify(root!.toJSON());
   expect(flat).toContain("Manual pitch (degrees)");
   expect(flat).toContain("Manual roll (degrees)");
   expect(flat).toContain("Tilt sensors unavailable or permission denied. Assuming a level phone; leveling is unverified.");
   expect(flat).toContain("Tilt sensors unavailable. Enter tilt manually if measured, or leave 0 for an assumed-level phone.");
   const inputs=root!.root.findAll((n:any)=>n.type==="input"&&n.props.type==="number"&&n.props.min==="-90");
   expect(inputs).toHaveLength(2);
   await act(async()=>{inputs[0].props.onChange({target:{value:"7"}});});
   expect(onManualTiltChange).toHaveBeenCalledWith({pitchDeg:7,rollDeg:0,active:true});
   await act(async()=>{root!.update(<DtlSetup m={monitor("ready")} prefs={prefs} imu={{status:"live",request:vi.fn()} as never} manualTilt={manualTilt} onManualTiltChange={onManualTiltChange}/>);});
   const liveFlat=JSON.stringify(root!.toJSON());
   expect(liveFlat).not.toContain("Manual pitch (degrees)");
   expect(liveFlat).not.toContain("Manual roll (degrees)");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
});
describe("DtlSetup warnings and live pose",()=>{
 it("displays stored ball-size warnings",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   const dtl=dtlCalibration({warnings:["Ball looks smaller than expected for a 42.67 mm ball at the recommended distance. Move the phone closer or check that you use the main 1x rear lens."]});
   await act(async()=>{root=create(<DtlSetup m={monitor("ready",{c:{...initial,x:54,y:150,diameter:21.7,dtl}})} prefs={prefs} imu={{status:"unsupported",request:vi.fn()} as never}/>);});
   expect(JSON.stringify(root!.toJSON())).toContain("Ball looks smaller than expected for a 42.67 mm ball at the recommended distance.");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
 it("shows the warning badge for a drifted live pose",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   const dtl=dtlCalibration({imuStatus:"live",badge:"trusted",badgeReason:"Distance 2.5 m; ball 22 px."});
   await act(async()=>{root=create(<DtlSetup m={monitor("ready",{c:{...initial,x:54,y:150,diameter:21.7,dtl}})} prefs={prefs} imu={{status:"live",request:vi.fn()} as never} pose={{pitchDeg:7,rollDeg:0,headingDeg:180,imuStatus:"live"}}/>);});
   const flat=JSON.stringify(root!.toJSON());
   expect(flat).toContain("DTL calibration warning");
   expect(flat).toContain("drifted");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
 it("shows the check badge and unverified warning for an assumed pose",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   const dtl=dtlCalibration({frame:{width:1080,height:1920},origin:{x:540,y:1500},refs:{origin:{x:540,y:1500},targetEnd:{x:540,y:540}}});
   await act(async()=>{root=create(<DtlSetup m={monitor("ready",{c:{...initial,x:540,y:1500,diameter:21.7,dtl}})} prefs={prefs} imu={{status:"unsupported",request:vi.fn()} as never} pose={{pitchDeg:0,rollDeg:0,headingDeg:null,imuStatus:"assumed"}}/>);});
   const flat=JSON.stringify(root!.toJSON());
   expect(flat).toContain("DTL check calibration");
   expect(flat).toContain("unverified");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
 it("has no range inputs",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   await act(async()=>{root=create(<DtlSetup m={monitor("ready")} prefs={prefs} imu={{status:"unsupported",request:vi.fn()} as never}/>);});
   expect(root!.root.findAllByProps({type:"range"})).toHaveLength(0);
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
});
describe("Guidance DTL badge",()=>{
 const preferences={...DEFAULT_PREFERENCES,cameraMode:"dtl"} as never;
 it("renders the DTL check badge at ready and calibrate stages",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   await act(async()=>{root=create(<Guidance m={monitor("ready")} scanning={false} preferences={preferences} onSettings={()=>{}}/>);});
   const readyFlat=JSON.stringify(root!.toJSON());
   expect(readyFlat).toContain("DTL check calibration");
   expect(readyFlat).toContain("Assuming a level phone; leveling is unverified.");
   await act(async()=>{root!.update(<Guidance m={monitor("calibrate")} scanning={false} preferences={preferences} onSettings={()=>{}}/>);});
   expect(JSON.stringify(root!.toJSON())).toContain("DTL check calibration");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
 it("renders no DTL badge without a stored DTL calibration",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  let root:ReactTestRenderer;
  try{
   const m=monitor("ready",{c:{...initial,x:54,y:150,diameter:21.7}});
   await act(async()=>{root=create(<Guidance m={m} scanning={false} preferences={preferences} onSettings={()=>{}}/>);});
   expect(JSON.stringify(root!.toJSON())).not.toContain("DTL check calibration");
  }finally{await act(async()=>root!.unmount());vi.unstubAllGlobals();}
 });
});
describe("Overlay DTL source",()=>{
 it("uses the DTL trust color, refs, and unavailable fallback",()=>{
  const source=readFileSync("src/components/Overlay.tsx","utf8");
  expect(source).toContain("DTL overlay unavailable");
  expect(source).toContain("dtlOverlayColor");
  expect(source).toContain("live.refs.targetEnd");
  expect(source).toContain("live.origin");
 });
});
