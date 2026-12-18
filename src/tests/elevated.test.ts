import { it,expect } from "vitest";
import { initial,blank,type Calibration } from "../types";
import { plane,valid } from "../calibration/projection";
import { mountGeometry,hasMountCalibration,canCaptureBall } from "../calibration/mount";
import { measure } from "../tracking/measurement";
const c:Calibration={...initial,quick:true,view:"elevated",height:150,groundDistance:100,mountConfirmed:true,x:400,y:225,diameter:45,elevatedOrigin:{x:400,y:225,diameter:45}};
function image(x:number,z:number,cfg=c) {
  const g=mountGeometry(cfg),s=cfg.elevatedOrigin!.diameter/.04267;
  const factor=1-z*g.sin/g.range;
  return {x:400+s*x/factor,y:225-s*z*g.cos/factor};
}
it("reconstructs the assumed vertical launch plane from a tilted camera",()=> {
  for(const height of [80,150,160]) {
    const cfg={...c,height};
    for(const [x,z] of [[.2,.1],[.5,.25],[.8,.4]]) {
      const p=plane(image(x,z,cfg),cfg);
      expect(p.x).toBeCloseTo(x,8);expect(p.y).toBeCloseTo(z,8);
    }
  }
});
it("keeps camera geometry fixed when address moves along the target line",()=> {
  const address=image(.15,0),cfg={...c,...address};
  const p=plane(image(.4,.1),cfg);
  expect(p.x).toBeCloseTo(.25,8);expect(p.y).toBeCloseTo(.1,8);
});
it("requires confirmed, finite geometry and an automatic ball reference before showing estimated metrics",()=> {
  expect(valid(c)).toBe(true);
  for(const cfg of [{...c,mountConfirmed:false},{...c,groundDistance:0},{...c,height:NaN},{...c,elevatedOrigin:undefined}]) {
    expect(hasMountCalibration(cfg)).toBe(false);expect(valid(cfg)).toBe(false);
  }
});
it("withholds flight metrics for an almost overhead view",()=> {
  const result=measure({...blank}, {...c,groundDistance:30});
  expect(result.launch).toBeNull();
  expect(result.warnings.join(" ")).toContain("View too steep");
});

it("permits capture from a valid observed ball without allowing uncalibrated metrics",()=> {
  const cfg={...c,mountConfirmed:false,elevatedOrigin:undefined};
  expect(canCaptureBall(cfg)).toBe(true);
  const result=measure({...blank},cfg);
  expect(result.launch).toBeNull();
  expect(result.warnings.join(" ")).toContain("Confirm camera height");
});
