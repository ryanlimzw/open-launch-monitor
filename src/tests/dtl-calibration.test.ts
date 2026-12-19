import {describe,it,expect} from "vitest";
import {dtlFocalLength,dtlDistanceM,buildDtlCalibration,phoneDistanceGuide,dtlTargetPxRange,dtlBadgeLabel,dtlOverlayColor,dtlTrust,ballSizeWarnings,dtlDriftWarning,applyLivePose} from "../calibration/dtl";
const frame={width:1080,height:1920};
const baseInput={origin:{x:540,y:1500},frame,lensHeightCm:150};
const live=(pitchDeg=0,rollDeg=0,headingDeg:number|null=180)=>({pitchDeg,rollDeg,headingDeg,imuStatus:"live" as const});
describe("Portrait DTL calibration",()=>{
 it("scales the nominal portrait lens",()=>{expect(dtlFocalLength({width:1080,height:1920})).toBe(1272);expect(dtlFocalLength({width:720,height:1280})).toBe(848);});
 it("derives distance from ball diameter",()=>{expect(dtlDistanceM(21.7,{width:1080,height:1920})).toBeCloseTo(2.5,1);});
 it("builds an automatic profile with live pose",()=>{const c=buildDtlCalibration({origin:{x:540,y:1500},ballDiameterPx:21.7,frame:{width:1080,height:1920},lensHeightCm:150,pose:{pitchDeg:0,rollDeg:0,headingDeg:180,imuStatus:"live"}})!;expect(c.profile).toBe("portrait-9x16-1x");expect(c.origin).toEqual({x:540,y:1500});expect(c.badge).toBe("trusted");});
 it("provides advisory distance guidance from ball size and lens height",()=>{const frame={width:1080,height:1920};expect(phoneDistanceGuide({ballDiameterPx:18,lensHeightCm:150,frame}).status).toBe("ok");expect(phoneDistanceGuide({ballDiameterPx:18,lensHeightCm:150,frame}).distanceM).toBeCloseTo(3,1);expect(phoneDistanceGuide({ballDiameterPx:12,lensHeightCm:150,frame}).status).toBe("move-closer");expect(phoneDistanceGuide({ballDiameterPx:30,lensHeightCm:150,frame}).status).toBe("move-farther");expect(phoneDistanceGuide({ballDiameterPx:18,lensHeightCm:250,frame}).minDistanceM).toBeCloseTo(3.325,3);expect(phoneDistanceGuide({ballDiameterPx:18,lensHeightCm:100,frame}).minDistanceM).toBe(2.5);expect(phoneDistanceGuide({ballDiameterPx:0,lensHeightCm:150,frame}).status).toBe("no-ball");expect(phoneDistanceGuide({ballDiameterPx:NaN,lensHeightCm:150,frame}).status).toBe("no-ball");const range=dtlTargetPxRange({lensHeightCm:150,frame});expect(range.minPx).toBeCloseTo(15.5,1);expect(range.maxPx).toBeCloseTo(21.7,1);});
 it("warns on ball-size mismatch in the initial calibration and stores the dtlTrust badge",()=>{
  const build=(ballDiameterPx:number)=>buildDtlCalibration({...baseInput,ballDiameterPx,pose:live()})!;
  const trusted=build(21.7);
  expect(trusted.badge).toBe("trusted");
  expect(trusted.warnings.some(w=>w.includes("Ball"))).toBe(false);
  const small=build(12);
  expect(small.badge).toBe("warning");
  expect(small.warnings.some(w=>w.includes("smaller than expected"))).toBe(true);
  const large=build(40);
  expect(large.badge).toBe("warning");
  expect(large.warnings.some(w=>w.includes("larger than expected"))).toBe(true);
  const tooSmall=build(5);
  expect(tooSmall.warnings.some(w=>w.includes("too small"))).toBe(true);
 });
 it("labels and colors DTL badges",()=>{
  expect(dtlBadgeLabel("trusted")).toBe("DTL trusted");
  expect(dtlBadgeLabel("check")).toBe("DTL check calibration");
  expect(dtlBadgeLabel("warning")).toBe("DTL calibration warning");
  expect(dtlOverlayColor("trusted")).toBe("#c1ff69");
  expect(dtlOverlayColor("check")).toBe("#ffc477");
  expect(dtlOverlayColor("warning")).toBe("#ff7b7b");
 });
 it("derives the trust badge from warnings and ball size",()=>{
  expect(dtlTrust([],2.5,20).badge).toBe("trusted");
  expect(dtlTrust(["Tilt sensors unavailable or permission denied. Assuming a level phone; leveling is unverified."],2.5,20).badge).toBe("check");
  expect(dtlTrust(["Phone is off level by 6°. Live tilt is applied; re-check the tripod."],2.5,20).badge).toBe("warning");
  expect(dtlTrust(["Ball looks smaller than expected for a 42.67 mm ball at the recommended distance."],2.5,20).badge).toBe("warning");
 });
 it("reports ball-size warnings outside the expected pixel range",()=>{
  expect(ballSizeWarnings({ballDiameterPx:20,lensHeightCm:150,frame})).toEqual([]);
  expect(ballSizeWarnings({ballDiameterPx:12,lensHeightCm:150,frame}).some(w=>w.includes("smaller than expected"))).toBe(true);
  expect(ballSizeWarnings({ballDiameterPx:40,lensHeightCm:150,frame}).some(w=>w.includes("larger than expected"))).toBe(true);
  expect(ballSizeWarnings({ballDiameterPx:5,lensHeightCm:150,frame}).some(w=>w.includes("too small"))).toBe(true);
 });
 it("detects tilt drift and heading changes",()=>{
  expect(dtlDriftWarning({pitchDeg:3,rollDeg:0,headingDeg:null,targetHeadingDeg:null})).toBeNull();
  expect(dtlDriftWarning({pitchDeg:6,rollDeg:0,headingDeg:null,targetHeadingDeg:null})).toContain("drifted");
  expect(dtlDriftWarning({pitchDeg:0,rollDeg:0,headingDeg:195,targetHeadingDeg:180})).toContain("heading changed");
  expect(dtlDriftWarning({pitchDeg:0,rollDeg:0,headingDeg:359,targetHeadingDeg:1})).toBeNull();
 });
 it("applies live poses without mutating the stored calibration",()=>{
  const dtl=buildDtlCalibration({...baseInput,ballDiameterPx:21.7,pose:live()})!;
  const snapshot=JSON.stringify(dtl);
  const level=applyLivePose(dtl,live(0,0,180));
  expect(level.pitchRad).toBe(0);
  expect(level.rollRad).toBe(0);
  expect(level.yawRad).toBe(0);
  expect(level.refs.origin).toEqual(dtl.origin);
  const tilted=applyLivePose(dtl,live(6));
  expect(tilted.warnings.some(w=>w.includes("drifted"))).toBe(true);
  expect(tilted.badge).toBe("warning");
  const back=applyLivePose(tilted,live(0));
  expect(back.warnings.some(w=>w.includes("drifted"))).toBe(false);
  expect(JSON.stringify(dtl)).toBe(snapshot);
  expect(applyLivePose(dtl,live(7,0,180)).badge).toBe("warning");
  const turned=applyLivePose(dtl,{...live(0,0,195),imuStatus:"live"});
  expect(turned.yawRad).toBeCloseTo(Math.PI/12,5);
  expect(turned.warnings.some(w=>w.includes("heading changed"))).toBe(true);
 });
 it("treats assumed poses as zero tilt and keeps manual values",()=>{
  const dtl=buildDtlCalibration({...baseInput,ballDiameterPx:21.7,pose:live()})!;
  const assumed=applyLivePose(dtl,{pitchDeg:7,rollDeg:7,headingDeg:180,imuStatus:"assumed"});
  expect(assumed.pitchRad).toBe(0);
  expect(assumed.rollRad).toBe(0);
  expect(assumed.warnings.some(w=>w.includes("unverified"))).toBe(true);
  expect(assumed.badge).toBe("check");
  const assumedBuilt=buildDtlCalibration({...baseInput,ballDiameterPx:21.7,pose:{pitchDeg:7,rollDeg:7,headingDeg:180,imuStatus:"assumed"}})!;
  expect(assumedBuilt.pitchRad).toBe(0);
  expect(assumedBuilt.rollRad).toBe(0);
  expect(assumedBuilt.warnings.some(w=>w.includes("unverified"))).toBe(true);
  expect(assumedBuilt.badge).toBe("check");
  const manual=applyLivePose(dtl,{pitchDeg:7,rollDeg:0,headingDeg:180,imuStatus:"manual"});
  expect(manual.pitchRad).toBeCloseTo(7*Math.PI/180,5);
  expect(manual.rollRad).toBe(0);
  expect(manual.imuStatus).toBe("manual");
  expect(manual.warnings.some(w=>w.includes("drifted"))).toBe(false);
 });
});
