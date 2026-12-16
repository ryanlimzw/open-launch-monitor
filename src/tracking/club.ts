import type { Calibration } from "../types";
import { plane, scale } from "../calibration/projection";
// Estimate the projected velocity of a compact head approaching the address point.
// Reject merged motion, large shape changes and paths that miss the ball.
export function clubSpeed(
  frames: { g: Uint8Array; t: number }[],
  bg: Float32Array,
  w: number,
  c: Calibration,
) {
  const d = scale(c) * 0.04267;
  if (d < 6 || d > 100) return null;
  const path = [];
  for (const { g, t } of frames.slice(-7, -1)) {
    let lo = w,
      hi = 0,
      top = g.length / w,
      bottom = 0,
      count = 0;
    for (
      let y = Math.max(0, Math.floor(c.y - 2.8 * d));
      y < Math.min(g.length / w, c.y + d * 1.4);
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(c.x - (c.sign > 0 ? 16 : 1) * d));
        x < Math.min(w, c.x + (c.sign > 0 ? 1 : 16) * d);
        x++
      ) {
        if (Math.abs(g[y * w + x] - bg[y * w + x]) < 48) continue;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        count++;
      }
    }
    const width = hi - lo + 1,
      height = bottom - top + 1;
    if (
      width < 1.1 * d ||
      width > 4 * d ||
      height < 0.55 * d ||
      height > 2.7 * d ||
      count < 0.48 * width * height
    ) {
      path.length = 0;
      continue;
    }
    path.push({
      ...plane({ x: (hi + lo) / 2, y: (top + bottom) / 2 }, c),
      t,
      width,
    });
  }
  if (path.length < 3) return null;
  const first = path[0],
    last = path.at(-1)!,
    dt = (last.t - first.t) / 1000;
  if (
    dt <= 0 ||
    dt > 0.13 ||
    last.x < -0.11 ||
    last.x > 0.035 ||
    Math.abs(last.y) > 0.085 ||
    last.x - first.x < 0.08
  )
    return null;
  const vx = (last.x - first.x) / dt,
    vy = (last.y - first.y) / dt;
  if (vx < 1 || vx > 75 || Math.abs(vy) > vx * 0.6) return null;
  for (const [i, p] of path.entries()) {
    const elapsed = (p.t - first.t) / 1000;
    if (
      i &&
      (p.t <= path[i - 1].t || p.t - path[i - 1].t > 40 || p.x <= path[i - 1].x)
    )
      return null;
    if (
      Math.abs(p.width / first.width - 1) > 0.3 ||
      Math.hypot(p.x - first.x - vx * elapsed, p.y - first.y - vy * elapsed) >
        0.012
    )
      return null;
  }
  return Math.hypot(vx, vy);
}
