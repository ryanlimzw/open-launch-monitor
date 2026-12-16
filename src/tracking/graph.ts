import type { Candidate, Calibration } from "../types";
import { dist, scale, rad } from "../calibration/projection";
export class Kalman {
  v = 0;
  p = 4;
  q = 0;
  r = 1e5;
  constructor(public x: number) {}
  update(z: number, dt: number) {
    const a = this.p + 2 * this.q * dt + this.r * dt * dt + 0.15,
      b = this.q + dt * this.r;
    const e = z - this.x - this.v * dt;
    this.x += this.v * dt + (a / (a + 2)) * e;
    this.v += (b / (a + 2)) * e;
    this.p = (2 * a) / (a + 2);
    this.q = (2 * b) / (a + 2);
    this.r += 100 - (b * b) / (a + 2);
    return this.x;
  }
}
type Node = { path: Candidate[]; value: number; frame: number };
export function select(frames: Candidate[][], c: Calibration) {
  const nodes: Node[] = [],
    d = scale(c) * 0.04267;
  let best: Node = { path: [], value: 0, frame: 0 };
  frames.forEach((list, i) => {
    for (const p of list) {
      const angle = Math.atan2(c.y - p.y, (p.x - c.x) * c.sign) / rad;
      const gain =
        p.score - 0.25 - Math.abs(angle - c.target + c.sign * c.roll) / 180;
      let node: Node = { path: [p], value: gain - 0.15 * i, frame: i };
      for (const prev of nodes) {
        const gap = i - prev.frame;
        if (gap < 1 || gap > c.lost) continue;
        const a = prev.path.at(-1)!,
          b = prev.path.at(-2),
          dt = (p.t - a.t) / 1000;
        if (
          dt <= 0 ||
          (p.x - a.x) * c.sign < 0.15 * d ||
          dist(p, a) > 110 * scale(c) * dt
        )
          continue;
        let penalty = 0.12 * (gap - 1) + 0.35 * Math.abs(p.size / a.size - 1);
        if (b) {
          const ratio = (dt * 1000) / (a.t - b.t);
          const pred = {
            x: a.x + (a.x - b.x) * ratio,
            y: a.y + (a.y - b.y) * ratio,
          };
          penalty += (dist(pred, p) / Math.max(d, dist(p, a))) * 1.8;
        } else
          penalty +=
            (Math.abs(p.y - a.y - ((a.y - c.y) * (p.x - a.x)) / (a.x - c.x)) /
              Math.max(d, dist(p, a))) *
            0.45;
        const value = prev.value + gain - penalty;
        if (value > node.value)
          node = { path: [...prev.path, p], value, frame: i };
      }
      nodes.push(node);
      if (node.value > best.value) best = node;
    }
  });
  return best;
}
export function smooth(points: Candidate[]) {
  if (points.length < 2) return points;
  const x = new Kalman(points[0].x),
    y = new Kalman(points[0].y);
  const dt = (points[1].t - points[0].t) / 1000;
  x.v = (points[1].x - x.x) / dt;
  y.v = (points[1].y - y.x) / dt;
  return points.map((p, i) => {
    const s = i ? (p.t - points[i - 1].t) / 1000 : 0;
    return { ...p, x: x.update(p.x, s), y: y.update(p.y, s) };
  });
}
