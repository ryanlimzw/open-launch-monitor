import type { Frame } from "../types";
export const scenarios = [
  "Launch",
  "Practice swing",
  "Occlusion",
  "Blur",
  "Noise",
  "Stationary",
];
export function synthetic(
  i: number,
  t: number,
  sign = 1,
  scene = scenarios[0],
  yellow = false,
): Frame {
  const w = 800,
    h = 450,
    pixels = new Uint8ClampedArray(w * h * 4);
  let seed = 123 + i;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4;
      const v =
        48 +
        (18 * y) / h +
        ((8 * Math.floor(x / 100)) % 16) +
        (scene === "Noise" ? (seed = (seed * 16807) % 2147483647) % 50 : 0);
      pixels[j] = v * 0.6;
      pixels[j + 1] = v + 26;
      pixels[j + 2] = v;
      pixels[j + 3] = 255;
    }
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    v: number,
  ) {
    for (let a = y; a < y + height; a++)
      for (let b = x; b < x + width; b++)
        if (b >= 0 && b < w && a >= 0 && a < h) {
          const j = (a * w + b) * 4;
          pixels[j] = pixels[j + 1] = pixels[j + 2] = v;
        }
  }
  const origin = sign > 0 ? 150 : 650;
  rect(0, 359, w, 2, 130);
  rect(origin - 65, 50, 32, 260, 40);
  rect(origin + 25, 50, 32, 260, 40);
  rect(385, 150, 15, 15, 230);
  const n =
    scene === "Practice swing" || scene === "Stationary" ? 0 : Math.max(i, 0);
  if (i >= -4 && i < 6 && scene !== "Stationary")
    rect(origin + sign * i * 41 - 14, 334, 28, 12, 168);
  if (scene !== "Occlusion" || i !== 4)
    for (let y = -7; y <= 7; y++) {
      const r = Math.floor(Math.sqrt(49 - y * y));
      rect(
        origin + sign * n * 56 - r,
        350 - n * 19 + y,
        2 * r + 1 + (scene === "Blur" && n ? 21 : 0),
        1,
        251,
      );
    }
  if (yellow)
    for (let k = 0; k < pixels.length; k += 4)
      if (pixels[k] === 251) pixels[k + 2] = 20;
  return {
    camera: "Synthetic",
    w,
    h,
    t,
    pixels,
    audio: i === 1 ? t : -Infinity,
  };
}
