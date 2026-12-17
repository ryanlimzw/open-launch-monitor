import type { Calibration, Frame } from "../types";
import { scale } from "../calibration/projection";
export const radius = (c: Calibration) =>
  Math.max(28, Math.round((c.diameter || scale(c) * 0.04267 || 12) * 3.5));
export function difference(
  a: Uint8ClampedArray,
  i: number,
  b: Uint8ClampedArray,
  j: number,
) {
  i *= 4;
  j *= 4;
  return Math.max(
    Math.abs(a[i] - b[j]),
    Math.abs(a[i + 1] - b[j + 1]),
    Math.abs(a[i + 2] - b[j + 2]),
  );
}
// Scan horizontal edges, then check for a closed circular boundary in 16 directions.
const rays = Array.from({ length: 16 }, (_, i) => [
  Math.cos((i * Math.PI) / 8),
  Math.sin((i * Math.PI) / 8),
]);
export function locate(f: Frame, c: Calibration) {
  const { w, h, pixels: p } = f,
    wide = c.x < 0,
    r = radius(c);
  const left = Math.max(2, Math.floor(wide ? w * 0.05 : c.x - r)),
    right = Math.min(w - 2, Math.ceil(wide ? w * 0.95 : c.x + r));
  const top = Math.max(2, Math.floor(wide ? h * 0.38 : c.y - r)),
    bottom = Math.min(h - 2, Math.ceil(wide ? h * 0.95 : c.y + r));
  // Wide (quick-scan) mode uses looser thresholds to handle phone optics and varied lighting.
  const edgeThresh = wide ? 25 : 38;
  const rayThresh = wide ? 25 : 35;
  const scoreMin = wide ? 8 : 9;
  const hits: { x: number; y: number; diameter: number; score: number }[] = [];
  for (let y = top; y < bottom; y += wide ? 2 : 1) {
    let start = -1;
    for (let x = left; x < right; x++) {
      const i = y * w + x;
      if (difference(p, i, p, i - 2) < edgeThresh) continue;
      if (difference(p, i - 1, p, i - 3) >= edgeThresh) continue;
      const a = start;
      start = x;
      const d = x - a;
      if (a < 0 || d < (wide ? 6 : 4) || d > 120) continue;
      const cx = Math.round((a + x - 1) / 2),
        center = y * w + cx;
      if (
        cx < d * 0.75 ||
        cx + d * 0.75 >= w ||
        y < d * 0.75 ||
        y + d * 0.75 >= h
      )
        continue;
      let score = 0;
      for (const [u, v] of rays) {
        const inside =
          center + Math.round(0.35 * d * u) + w * Math.round(0.35 * d * v);
        const outside =
          center + Math.round(0.65 * d * u) + w * Math.round(0.65 * d * v);
        const edge = difference(p, inside, p, outside);
        if (
          edge >= rayThresh &&
          difference(p, inside, p, center) < Math.max(48, edge * 0.65) &&
          difference(p, outside, p, center) > 25
        )
          score++;
      }
      if (score < scoreMin) continue;
      const hit = { x: cx, y, diameter: d, score };
      const old = hits.findIndex(
        (k) => Math.hypot(k.x - cx, k.y - y) < Math.max(k.diameter, d) * 0.7,
      );
      if (old < 0) hits.push(hit);
      else if (
        score > hits[old].score ||
        (score === hits[old].score && d > hits[old].diameter)
      )
        hits[old] = hit;
      // In narrow mode, two distinct detections mean two balls – bail immediately.
      if (!wide && hits.length > 1) return { hint: "Keep just one ball in the box" };
    }
  }
  if (!hits.length)
    return { hint: "Place one ball against a contrasting background" };
  // In wide mode take the best-scoring candidate; a single false-positive is filtered
  // by the downstream 3-frame consistency check in the detector.
  hits.sort((a, b) => b.score - a.score);
  if (!wide && hits.length > 1) return { hint: "Keep just one ball in the box" };
  const ball = hits[0];
  if (!wide && Math.hypot(c.x - ball.x, c.y - ball.y) > ball.diameter * 0.4)
    return { hint: "Centre the ball on the mark" };
  if (
    !wide &&
    c.diameter &&
    Math.abs(ball.diameter - c.diameter) > c.diameter * 0.35
  )
    return { hint: "Check ball position and distance" };
  return { hint: "", ball };
}
export function inspectBall(f: Frame, c: Calibration, _d: number) {
  return locate(f, c).hint;
}
