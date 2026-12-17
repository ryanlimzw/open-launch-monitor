import { locate, difference } from "./address";
import { clubSpeed } from "../tracking/club";
import {
  blank,
  type Calibration,
  type Candidate,
  type Frame,
  type Status,
} from "../types";
import { gray, candidates } from "./candidates";
import { select } from "../tracking/graph";
import { scale } from "../calibration/projection";
export class Detector {
  bg = new Float32Array();
  buffer: { g: Uint8Array; t: number }[] = [];
  frames: Candidate[][] = [];
  private anchor?: { t: number; pixels: Uint8Array };
  private checkRest(g: Uint8Array, w: number, t: number, previous?: number) {
    const { s, c } = this;
    const d = c.diameter || scale(c) * 0.04267;
    s.holdMs = 0;
    if (
      !s.stable ||
      !s.present ||
      !s.diameter ||
      Math.abs(s.diameter - d) > d * 0.35 ||
      !Number.isFinite(d) ||
      d < 4 ||
      d > 104
    ) {
      this.anchor = undefined;
      return;
    }
    // Compare the entire address patch with the first resting frame, so slow
    // drift cannot accumulate unnoticed across adjacent frames.
    const r = Math.ceil(d * 0.65),
      side = 2 * r + 1;
    const pixels = new Uint8Array(side * side);
    let changed = 0,
      k = 0;
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const v = g[(Math.round(c.y) + y) * w + Math.round(c.x) + x];
        if (this.anchor && Math.abs(v - this.anchor.pixels[k]) > 35) changed++;
        pixels[k++] = v;
      }
    if (
      !this.anchor ||
      previous === undefined ||
      t <= previous ||
      t - previous > 250 ||
      changed > pixels.length * 0.065
    ) {
      this.anchor = { t, pixels };
    }
    s.holdMs = Math.min(2000, t - this.anchor.t);
  }
  reference?: Uint8ClampedArray;
  lock?: { x: number; y: number; diameter: number };
  locked = 0;
  still = 0;
  noise = 3;
  s: Status = { ...blank };
  gone = 0;
  started = 0;
  constructor(public c: Calibration) {}
  arm(c: Calibration) {
    this.c = c;
    if (this.s.stable && this.s.present) this.s.phase = "armed";
  }
  process(f: Frame) {
    const { w, h, t } = f,
      g = gray(f),
      s = this.s,
      c = this.c;
    if (this.bg.length !== g.length) this.bg = Float32Array.from(g);
    const prev = this.buffer.at(-1);
    let bright = 0,
      delta = 0,
      changed = 0;
    for (let k = 0; k < g.length; k += 19) {
      bright += g[k];
      const v = Math.abs(g[k] - (prev?.g[k] ?? g[k]));
      delta += v;
      if (v > 35) changed++;
    }
    s.light = (bright * 19) / g.length;
    s.shake =
      s.phase === "waiting"
        ? (changed * 19) / g.length
        : Math.max(s.shake * 0.96, (changed * 19) / g.length);
    this.noise = 0.9 * this.noise + (0.1 * delta * 19) / g.length;
    this.buffer.push({ g, t });
    if (this.buffer.length > 14) this.buffer.shift();
    if (t > this.buffer[0].t)
      s.fps = (1000 * (this.buffer.length - 1)) / (t - this.buffer[0].t);
    if (s.phase === "waiting") {
      // Quick-scan (before ball locked) uses looser stability so a phone on a
      // table or slightly uneven surface can still pass.
      const quickScan = c.quick && c.x < 0;
      this.still = s.shake < (quickScan ? 0.08 : 0.055) ? this.still + 1 : 0;
      s.stable = this.still >= (quickScan ? 8 : 12);
      for (let i = 0; i < g.length; i++)
        this.bg[i] = this.bg[i] * 0.8 + g[i] * 0.2;
      this.reference = f.pixels;
      if (c.x < 0 && !c.quick) return s;
      const { ball, hint } = locate(f, c);
      s.guidance = hint;
      s.diameter = ball?.diameter ?? 0;
      s.diagnostics = {
        candidateFound: !!ball,
        stable: s.stable,
        consecutiveDetections: this.locked,
        candidateScore: ball?.score ?? 0,
        };
      if (quickScan) {
        if (!ball || !s.stable) {
          this.locked = 0;
          this.lock = undefined;
          return s;
        }
        if (
          !this.lock ||
          Math.hypot(ball.x - this.lock.x, ball.y - this.lock.y) > 4 ||
          Math.abs(ball.diameter - this.lock.diameter) > 4
        ) {
          this.lock = ball;
          this.locked = 0;
        }
        if (++this.locked >= 3) s.found = this.lock;
        return s;
      }
      s.present = !s.guidance;
      this.checkRest(g, w, t, prev?.t);
      return s;
    }
    if (s.phase === "result" || s.phase === "moved") return s;
    if (s.shake > 0.32) {
      s.phase = "moved";
      s.stable = false;
      this.still = 0;
      this.frames = [];
      this.started = this.gone = 0;
      s.track = [];
      return s;
    }
    const r = Math.max(1, Math.floor(scale(c) * 0.014)),
      threshold = Math.max(20, this.noise * 2.7);
    let motion = 0,
      dark = 0,
      total = 0;
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const i = (Math.round(c.y) + y) * w + Math.round(c.x) + x;
        if (
          this.reference &&
          difference(f.pixels, i, this.reference, i) > Math.max(32, threshold)
        ) {
          motion++;
          dark++;
        }
        total++;
      }
    if (!this.started && motion / total > 0.38) {
      this.started = t;
      s.impact = t;
      s.clubSpeed = clubSpeed(this.buffer, this.bg, w, c);
      s.audio = Math.abs(f.audio - t) < 130 ? f.audio : null;
    }
    if (!this.started) return s;
    if (Math.abs(f.audio - this.started) < 130) s.audio = f.audio;
    this.gone = dark / total > 0.46 ? this.gone + 1 : 0;
    if (!this.gone) {
      this.started = 0;
      this.frames = [];
      s.phase = "armed";
      s.track = [];
      s.impact = null;
      return s;
    }
    this.frames.push(
      candidates(g, this.bg, w, h, t, c, threshold, f.pixels, this.reference),
    );
    const best = select(this.frames, c);
    s.track = best.path;
    if (this.gone >= 2 && s.track.length >= 2) s.phase = "tracking";
    if (
      this.frames.length - 1 - best.frame >= c.lost ||
      this.frames.length >= 26 ||
      t - this.started > 650
    ) {
      if (this.gone >= 2) s.phase = "result";
    }
    return s;
  }
}
