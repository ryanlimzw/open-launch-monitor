import type { Conditions, Flight, Launch } from "../types";
import { rad } from "../calibration/projection";
import { ball } from "./constants";
export function flight(l: Launch, e: Conditions, adjust = 0): Flight | null {
  const { dt, g, mass, cd, radius } = ball;
  const k =
    (0.5 * e.rho * Math.exp(-e.elevation / 8500) * cd * Math.PI * radius ** 2) /
    mass;
  const theta = (l.angle + adjust) * rad,
    phi = (l.direction ?? 0) * rad,
    u = l.speed * Math.cos(theta);
  if (
    ![l.speed, theta, phi, k, e.wind, e.cross, e.firmness].every(
      Number.isFinite,
    ) ||
    theta <= 0 ||
    theta >= Math.PI / 2 ||
    l.speed <= 0 ||
    k < 0
  )
    return null;
  let a = [
      0,
      0,
      0,
      u * Math.cos(phi),
      l.speed * Math.sin(theta),
      u * Math.sin(phi),
    ],
    apex = 0;
  const path = [[0, 0, 0]];
  function deriv([, , , x, y, z]: number[]) {
    x -= e.wind;
    z -= e.cross;
    const drag = k * Math.hypot(x, y, z);
    return [x + e.wind, y, z + e.cross, -drag * x, -g - drag * y, -drag * z];
  }
  const advance = (v: number[], factor: number) =>
    a.map((x, i) => x + factor * dt * v[i]);
  for (let i = 1; i <= 6000; i++) {
    const b = deriv(a),
      c = deriv(advance(b, 0.5)),
      d = deriv(advance(c, 0.5)),
      f = deriv(advance(d, 1));
    const next = advance(
      b.map((v, j) => (v + 2 * c[j] + 2 * d[j] + f[j]) / 6),
      1,
    );
    apex = Math.max(apex, next[1]);
    if (next[1] <= 0) {
      const frac = a[1] / (a[1] - next[1]),
        end = a.map((x, j) => x + (next[j] - x) * frac);
      path.push(end.slice(0, 3));
      return {
        carry: end[0],
        time: (i - 1 + frac) * dt,
        apex,
        offline: l.direction === null ? null : end[2],
        path,
        roll: (e.firmness ** 2 * end[3] ** 2) / (2 * g * 0.65),
      };
    }
    a = next;
    if (i % 5 === 0) path.push(a.slice(0, 3));
  }
  return null;
}
