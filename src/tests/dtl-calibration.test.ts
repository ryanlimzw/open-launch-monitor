import {describe,it,expect} from "vitest";
import {dtlFocalLength,dtlDistanceM,buildDtlCalibration} from "../calibration/dtl";
describe("Portrait DTL calibration",()=>{
 it("scales the nominal portrait lens",()=>{expect(dtlFocalLength({width:1080,height:1920})).toBe(1272);expect(dtlFocalLength({width:720,height:1280})).toBe(848);});
 it("derives distance from ball diameter",()=>{expect(dtlDistanceM(21.7,{width:1080,height:1920})).toBeCloseTo(2.5,1);});
 it("builds an automatic profile with live pose",()=>{const c=buildDtlCalibration({origin:{x:540,y:1500},ballDiameterPx:21.7,frame:{width:1080,height:1920},lensHeightCm:150,pose:{pitchDeg:0,rollDeg:0,headingDeg:180,imuStatus:"live"}})!;expect(c.profile).toBe("portrait-9x16-1x");expect(c.origin).toEqual({x:540,y:1500});expect(c.badge).toBe("trusted");});
});
