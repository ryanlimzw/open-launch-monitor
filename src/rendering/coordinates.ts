import type { Point } from "../types";
export function imagePoint(
  x: number,
  y: number,
  r: Pick<DOMRect, "left" | "top" | "width" | "height">,
  w: number,
  h: number,
): Point {
  return {
    x: Math.min(w - 1, Math.max(0, ((x - r.left) * w) / r.width)),
    y: Math.min(h - 1, Math.max(0, ((y - r.top) * h) / r.height)),
  };
}
