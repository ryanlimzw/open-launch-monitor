import { hasMountCalibration, mountGeometry } from "./mount";
import type { Calibration, Point } from "../types";
export const rad = Math.PI / 180;
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function scale(c: Calibration) {
  return c.ends.length === 2
    ? (dist(c.ends[0], c.ends[1]) * 100) / c.marker
    : c.diameter / 0.04267;
}
export function valid(c: Calibration) {
  return (
    [c.x, c.y, c.height, c.distance, c.marker, c.diameter, scale(c)].every(
      Number.isFinite,
    ) &&
    hasMountCalibration(c) &&
    c.x >= 0 &&
    c.y >= 0 &&
    (c.quick || (c.height > 0 && c.distance > c.height)) &&
    c.marker > 0 &&
    c.ends.length !== 1 &&
    scale(c) > 80 &&
    scale(c) < (c.quick ? 6000 : 2400)
  );
}
export function plane(p: Point, c: Calibration) {
  const a = c.roll * rad,
    x = p.x - c.x,
    y = c.y - p.y,
    s = scale(c);
  if (c.view === "elevated") {
    const g=mountGeometry(c),origin=c.elevatedOrigin;
    if(!g.valid||!origin)return {x:NaN,y:NaN};
    const focalScale=origin.diameter/.04267;
    const project=(point:Point)=> {
      const dx=point.x-origin.x,dy=origin.y-point.y;
      const v=(dx*Math.sin(a)+dy*Math.cos(a))/focalScale;
      const denom=g.cos+v*g.sin/g.range;
      if(denom<=1e-6)return {x:NaN,y:NaN};
      const z=v/denom;
      return {x:(dx*Math.cos(a)-dy*Math.sin(a))/focalScale*(1-z*g.sin/g.range),y:z};
    };
    const p0=project(c),p1=project(p);
    return {x:c.sign*(p1.x-p0.x),y:p1.y-p0.y};
  }
  if (c.quick) return { x: (c.sign * x) / s, y: y / s };
  const v = (x * Math.sin(a) + y * Math.cos(a)) / s;
  const sin = c.height / c.distance,
    cos = Math.sqrt(1 - sin * sin);
  const z = v / (cos + (v * sin * 100) / c.distance);
  return {
    x:
      ((c.sign * (x * Math.cos(a) - y * Math.sin(a))) / s) *
      (1 - (z * sin * 100) / c.distance),
    y: z,
  };
}
