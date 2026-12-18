import { mountGeometry } from "../calibration/mount";
import { plane, rad, valid, scale } from "../calibration/projection";
import { smooth } from "./graph";
import type { Calibration, Status, Launch } from "../types";
export function fit(t: number[], x: number[]) {
  const n = t.length,
    mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / n;
  const mid = mean(t),
    avg = mean(x);
  const slope =
    mean(t.map((v, i) => (v - mid) * (x[i] - avg))) /
    mean(t.map((v) => (v - mid) ** 2));
  return {
    slope,
    error: Math.sqrt(
      mean(x.map((v, i) => (v - avg - slope * (t[i] - mid)) ** 2)),
    ),
  };
}
// Median pairwise slope limits the influence of a misplaced centroid.
// Keep ordinary residuals for the quality gate so smoothing cannot conceal outliers.
function robust(t: number[], values: number[]) {
  const slopes: number[] = [];
  for (let i = 0; i < t.length; i++)
    for (let j = i + 1; j < t.length; j++)
      slopes.push((values[j] - values[i]) / (t[j] - t[i]));
  slopes.sort((a, b) => a - b);
  const mid = (slopes.length - 1) / 2;
  return (slopes[Math.floor(mid)] + slopes[Math.ceil(mid)]) / 2;
}
export function angles(x: number, y: number, z: number | null): Launch {
  return {
    speed: Math.hypot(x, y, z ?? 0),
    angle: Math.atan2(y, Math.hypot(x, z ?? 0)) / rad,
    direction: z === null ? null : Math.atan2(z, x) / rad,
    projected: z === null,
  };
}
export function measure(
  s: Status,
  c: Calibration,
): { launch: Launch | null; confidence: number; warnings: string[] } {
  const raw = s.track.slice(0, 10),
    n = raw.length;
  const fail = {
    launch: null,
    confidence: 0,
    warnings: ["Insufficient visual data"],
  };
  if(c.view==="elevated") {
    const g=mountGeometry(c);
    if(!c.mountConfirmed||!g.valid)return {...fail,warnings:["Confirm camera height and horizontal ground distance before calculating estimates."]};
    if(g.pitch>=65)return {...fail,warnings:["View too steep: ball tracking is available, but vertical launch and flight metrics cannot be recovered reliably from this single camera."]};
  }
  if (
    !valid(c) ||
    raw.filter((p) => !p.manual).length < 3 ||
    raw.some(
      (p, i) => !Number.isFinite(p.x + p.y + p.t) || (i && p.t <= raw[i - 1].t),
    )
  )
    return fail;
  const t = raw.map((p) => (p.t - raw[0].t) / 1000),
    p = smooth(raw).map((v) => plane(v, c));
  const x = fit(
      t,
      p.map((v) => v.x),
    ),
    y = fit(
      t,
      p.map((v) => v.y),
    );
  const obs = raw.map((v) => plane(v, c));
  x.slope = robust(
    t,
    p.map((v) => v.x),
  );
  y.slope = robust(
    t,
    p.map((v) => v.y),
  );
  const residual =
    Math.hypot(
      fit(
        t,
        obs.map((v) => v.x),
      ).error,
      fit(
        t,
        obs.map((v) => v.y),
      ).error,
    ) * scale(c);
  const blur = Math.max(...raw.map((v) => v.blur)),
    continuity = Math.min(1, (n - 1) / (t[n - 1] * s.fps));
  const quality = raw.reduce((a, v) => a + v.score, 0) / n;
  const confidence = Math.max(
    0,
    Math.min(
      99,
      Math.round(
        100 *
          (0.17 * Math.min(1, n / 6) +
            0.18 * Math.exp(-residual / 4) +
            0.12 * continuity +
            0.13 * (c.ends.length === 2 ? 1 : 0.72) +
            0.12 * Math.min(1, s.fps / 60) +
            0.12 * (1 - blur) +
            0.08 * quality +
            0.08 * quality +
            (s.audio !== null ? 0.03 : 0)),
      ),
    ),
  );
  // Resolve depth only for well-resolved spheres with significant apparent diameter change.
  let lateral: number | null = null,
    forward = x.slope,
    up = y.slope;
  const sizes = raw.map((v) => v.size),
    span = Math.max(...sizes) - Math.min(...sizes);
  if (
    !c.quick &&
    n >= 6 &&
    Math.min(...sizes) >= 24 &&
    span >= 5 &&
    blur < 0.12 &&
    c.diameter >= 24 &&
    !raw.some((v) => v.manual)
  ) {
    const sin = c.height / c.distance,
      cos = Math.sqrt(1 - sin * sin);
    const depth = raw.map(
      (v) => (c.distance / 100) * (c.diameter / v.size - 1),
    );
    const vertical = raw.map(
      (v) =>
        ((((c.y - v.y) * Math.cos(c.roll * rad) +
          (v.x - c.x) * Math.sin(c.roll * rad)) /
          scale(c)) *
          c.diameter) /
        v.size,
    );
    const side = fit(
      t,
      depth.map((z, i) => z * cos + vertical[i] * sin),
    );
    const rise = fit(
      t,
      depth.map((z, i) => vertical[i] * cos - z * sin),
    );
    if (
      side.error < 0.02 &&
      rise.error < 0.02 &&
      Math.abs(side.slope) < x.slope * 0.6 &&
      Math.abs(side.slope) * t[n - 1] > 0.08
    ) {
      lateral = -c.sign * side.slope;
      up = rise.slope;
      forward = fit(
        t,
        raw.map(
          (v) =>
            (((c.sign *
              ((v.x - c.x) * Math.cos(c.roll * rad) -
                (c.y - v.y) * Math.sin(c.roll * rad))) /
              scale(c)) *
              c.diameter) /
            v.size,
        ),
      ).slope;
    }
  }
  const launch = angles(forward, up, lateral);
  if (
    !Number.isFinite(confidence + launch.speed) ||
    confidence < 65 ||
    residual > 6 ||
    blur > 0.5 ||
    quality < 0.53 ||
    continuity < 0.45 ||
    s.fps < 15 ||
    launch.speed > 105 ||
    forward <= 0 ||
    launch.angle < 0 ||
    launch.angle > 80
  )
    return fail;
  const warnings = [
    "No spin model. Carry may differ substantially from real flight.",
  ];
  if (lateral === null)
    warnings.push(
      "Face-on projection only. Direction and offline distance unavailable.",
    );
  if (c.manualAddress) warnings.push("Ball centre and diameter supplied by the user. Scale and speed depend on circle alignment; ball identity was not automatically verified.");
  if (s.fps < 50) warnings.push("Low frame rate limits tracking.");
  if(c.view==="elevated") warnings.push("Elevated-view calibrated estimate assumes a camera aimed at the ball and motion confined to the target's vertical plane. Depth motion, lens distortion and setup errors are unresolved.");
  if (c.quick && c.view!=="elevated")
    warnings.push(
      "Quick Start assumes a level face-on view and standard ball size. Speed and angle are approximate.",
    );
  return {
    launch,
    confidence: c.view==="elevated" ? Math.min(70,confidence) : c.quick ? Math.min(80, confidence) : confidence,
    warnings,
  };
}
