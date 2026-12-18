import { difference } from "./address";
import { rad, scale } from "../calibration/projection";
import type { Calibration, Candidate, Frame } from "../types";
export function gray(f: Frame) {
  const g = new Uint8Array(f.w * f.h);
  for (let i = 0; i < g.length; i++)
    g[i] =
      (f.pixels[4 * i] + 2 * f.pixels[4 * i + 1] + f.pixels[4 * i + 2]) >> 2;
  return g;
}
export function score(
  motion: number,
  brightness: number,
  shape: number,
  ratio: number,
  contrast: number,
) {
  return (
    0.23 * Math.min(1, motion / 110) +
    (0.18 * brightness) / 255 +
    0.2 * shape +
    0.24 * Math.min(ratio, 1 / ratio) +
    0.15 * Math.min(1, contrast / 80)
  );
}
export function candidates(
  g: Uint8Array,
  bg: Float32Array,
  w: number,
  h: number,
  t: number,
  c: Calibration,
  threshold: number,
  pixels?: Uint8ClampedArray,
  reference?: Uint8ClampedArray,
) {
  const d = scale(c) * 0.04267,
    m = new Uint8Array(g.length),
    clean = m.slice();
  const from = c.quick ? 2 : Math.max(
      2,
      Math.floor(c.x - (c.sign === 1 ? d : (w * c.roi) / 100)),
    ),
    to = c.quick ? w - 2 : Math.min(
      w - 2,
      Math.ceil(c.x + (c.sign === 1 ? (w * c.roi) / 100 : d)),
    );
  for (let x = from; x < to; x++) {
    const dx = (x - c.x) * c.sign,
      cy =
        c.y -
        Math.tan(c.target * rad) * dx +
        Math.tan(c.roll * rad) * (x - c.x);
    const r = d * 2 + Math.max(0, dx) * 1.45;
    for (
      let y = c.quick ? 2 : Math.max(2, Math.floor(cy - r));
      y < (c.quick ? h - 2 : Math.min(h - 2, cy + r));
      y++
    ) {
      const k = y * w + x;
      if (
        pixels && reference
          ? difference(pixels, k, reference, k) > Math.max(32, threshold)
          : Math.abs(g[k] - bg[k]) > threshold
      )
        m[k] = 1;
    }
  }
  // Majority filter removes isolated pixels and fills pinholes.
  for (let k = w + 1; k < g.length - w - 1; k++) {
    if (!m[k] && !m[k - 1]) continue;
    if (
      m[k] +
        m[k + 1] +
        m[k - 1] +
        m[k + w] +
        m[k - w] +
        m[k + w + 1] +
        m[k + w - 1] +
        m[k - w + 1] +
        m[k - w - 1] >=
      5
    )
      clean[k] = 1;
  }
  const list: Candidate[] = [];
  for (let i = 0; i < clean.length; i++)
    if (clean[i]) {
      const queue = [i];
      clean[i] = 0;
      let l = w,
        r = 0,
        u = h,
        b = 0,
        sum = 0,
        diff = 0;
      for (let q = 0; q < queue.length; q++) {
        const k = queue[q],
          x = k % w,
          y = Math.floor(k / w);
        l = Math.min(l, x);
        r = Math.max(r, x);
        u = Math.min(u, y);
        b = Math.max(b, y);
        sum += g[k];
        diff +=
          pixels && reference
            ? difference(pixels, k, reference, k)
            : Math.abs(g[k] - bg[k]);
        for (const j of [k + 1, k - 1, k + w, k - w])
          if (clean[j]) {
            clean[j] = 0;
            queue.push(j);
          }
      }
      const a = r - l + 1,
        z = b - u + 1,
        size = Math.min(a, z),
        n = queue.length,
        x = (l + r) / 2,
        y = (u + b) / 2;
      if (
        size < Math.max(2, d * 0.32) ||
        size > d * 1.9 ||
        Math.max(a, z) > d * 4 ||
        (x - c.x) * c.sign < d * 0.65
      )
        continue;
      const shape = size / Math.max(a, z),
        contrast = diff / n;
      const mask = Math.abs(x - c.x) < d * 4 && y < c.y - 3 * d;
      list.push({
        x,
        y,
        t,
        size,
        score:
          score(
            diff / n,
            Math.max(sum / n, diff / n),
            shape,
            size / d,
            contrast,
          ) - (mask ? 0.38 : 0),
        blur: 1 - shape,
      });
    }
  return list.sort((a, b) => b.score - a.score).slice(0, 8);
}
