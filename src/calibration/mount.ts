import type { Calibration } from "../types";
export const ELEVATED_DEFAULTS = {view:"elevated" as const,height:150,groundDistance:100,mountConfirmed:false};
// Height and ground distance are centimetres; range is returned in metres.
export function mountGeometry(c:Calibration) {
  const h=(c.height-2.1335)/100,d=(c.groundDistance??0)/100;
  const range=Math.hypot(h,d);
  return {valid:Number.isFinite(h+d)&&h>0&&h<=10&&d>0&&d<=100,
    range,sin:h/range,cos:d/range,pitch:Math.atan2(h,d)*180/Math.PI};
}
export function hasMountCalibration(c:Calibration) {
  return c.view!=="elevated" || (!!c.mountConfirmed&&mountGeometry(c).valid&&!!c.elevatedOrigin&&Number.isFinite(c.elevatedOrigin.x+c.elevatedOrigin.y+c.elevatedOrigin.diameter)&&c.elevatedOrigin.diameter>=6);
}

// Capture can proceed without a metric calibration; measurement stays gated.
export function canCaptureBall(c:Calibration) {
  return Number.isFinite(c.x+c.y+c.diameter)&&c.x>=0&&c.y>=0&&c.diameter>=6;
}
