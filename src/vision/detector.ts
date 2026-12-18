import { BallMotionGate } from "../tracking/ballMotion";
import { canCaptureBall } from "../calibration/mount";
import { BallTracker, type BallObservation } from "./ballTracker";
import { AddressTracker } from "../tracking/address";
import { cameraMotion } from "./readiness";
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
  ballTracker = new BallTracker();
  ballMotion = new BallMotionGate();
  private observation?: BallObservation;
  addressTracker = new AddressTracker();
  private repositioning = false;
  scans = 0;
  private missingSince?: number;
  private stationarySince?: number;
  private observe(f: Frame) {
    this.scans++;
    this.observation = this.c.quick ? this.ballTracker.observe(f,this.c.searchBox,this.s.phase!=="armed") : undefined;
    const result = this.observation ? {ball:this.observation.ball,hint:this.observation.reason} : locate(f,this.c);
    this.s.detectorMode = this.observation?.mode;
    this.s.detectorMs = this.observation?.processingMs;
    this.s.fullSearches = this.ballTracker.searches;
    this.s.localUpdates = this.ballTracker.localUpdates;
    this.s.ballMoving=this.ballMotion.update(result.ball,f.t);
    this.repositioning = this.addressTracker.update(result.ball, f.t, this.c);
    this.s.addressTrack = [...this.addressTracker.history];
    this.s.addressBall = result.ball ? { ...result.ball, t:f.t } : undefined;
    this.s.diagnostics = {
      candidateFound: !!result.ball, stable: this.s.stable,
      consecutiveDetections: this.observation?.matches ?? this.locked, candidateScore: result.ball?.score ?? 0,
    };
    return result;
  }
  private searchAgain() {
    this.s.phase = "waiting";
    this.s.present = false;
    this.s.found = undefined;
    this.s.diameter = 0;
    this.s.holdMs = 0;
    this.s.readyToArm = false;
    this.stationarySince = undefined;
    this.s.track = [];
    this.s.impact = this.s.audio = null;
    this.s.guidance = "Searching continuously for the next ball";
    this.lock = undefined;
    this.locked = this.gone = this.started = 0;
    this.missingSince = undefined;
    this.frames = [];
  }
  lockStarted = 0;
  bg = new Float32Array();
  buffer: { g: Uint8Array; t: number }[] = [];
  frames: Candidate[][] = [];
  private anchor?: { t: number; pixels: Uint8Array };
  private checkRest(g: Uint8Array, w: number, t: number, previous?: number) {
    const { s, c } = this;
    const d = c.diameter || scale(c) * 0.04267;
    s.holdMs = 0;
    if (
      !s.present ||
      !s.diameter ||
      Math.abs(s.diameter - d) > d * 0.35 ||
      !Number.isFinite(d) ||
      d < 4 ||
      d > (c.manualAddress ? 200 : 104)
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
    if (canCaptureBall(c) && this.s.present && !this.s.ballMoving) {this.s.phase = "armed";return true;}
    return false;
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
    const movement = cameraMotion(g, prev?.g, w, h, c);
    s.shake = s.phase === "waiting" ? movement : Math.max(s.shake * .8, movement);
    this.noise = 0.9 * this.noise + (0.1 * delta * 19) / g.length;
    this.buffer.push({ g, t });
    if (this.buffer.length > 14) this.buffer.shift();
    if (t > this.buffer[0].t)
      s.fps = (1000 * (this.buffer.length - 1)) / (t - this.buffer[0].t);
    if (s.phase === "waiting") {
      // Quick-scan (before ball locked) uses looser stability so a phone on a
      // table or slightly uneven surface can still pass.
      const quickScan = c.quick && c.x < 0;
      this.still = s.shake < 0.055 ? this.still + 1 : 0;
      s.stable = this.still >= (quickScan ? 8 : 12) && s.light > 8;
      for (let i = 0; i < g.length; i++)
        this.bg[i] = this.bg[i] * 0.8 + g[i] * 0.2;
      this.reference = f.pixels;
      if (c.x < 0 && !c.quick) return s;
      s.found = undefined;
      s.present = false;
      s.holdMs = 0;
      s.readyToArm = false;
      const { ball, hint } = this.observe(f);
      s.guidance = hint;
      s.diameter = ball?.diameter ?? 0;
      if (c.quick) {
        s.present = !!this.observation?.confirmed;
        this.locked = this.observation?.matches ?? 0;
        if (!ball) { this.stationarySince = undefined; return s; }
        this.lock = ball;
        if(s.present && (!canCaptureBall(c) || Math.abs(ball.diameter-c.diameter)>c.diameter*.25 || Math.hypot(ball.x-c.x,ball.y-c.y)>Math.max(4,ball.diameter*.2))) {
          s.found=ball;
          if(c.x>=0)s.placementChange={from:{x:c.x,y:c.y},to:{x:ball.x,y:ball.y},t};
        }
        if (s.present && !s.ballMoving) this.stationarySince ??= t;
        else this.stationarySince = undefined;
        s.holdMs = this.stationarySince === undefined ? 0 : Math.min(1000, t - this.stationarySince);
        s.readyToArm = s.present && ball.diameter >= 6 && s.holdMs >= 1000;
        s.guidance = ball.diameter<6 ? "Ball too small · move the camera closer" : s.ballMoving?"Ball moving · waiting for it to stop":this.observation?.reason;
        return s;
      }
      s.present = !s.guidance;
      this.checkRest(g, w, t, prev?.t);
      s.readyToArm = s.present && !s.ballMoving && s.holdMs >= 1000;
      return s;
    }
    if (s.phase === "result" || s.phase === "moved") return s;
    if (c.quick && !this.started) {
      // Arming must not freeze ball recognition or leave stale presence behind.
      const { ball } = this.observe(f);
      s.found = undefined;
      s.present = !!this.observation?.confirmed && !!ball && Math.hypot(ball.x-c.x,ball.y-c.y) < Math.max(6,c.diameter*.6) &&
        Math.abs(ball.diameter-c.diameter) < c.diameter*.5;
      s.diameter = s.present ? ball!.diameter : 0;
      s.readyToArm=s.present&&!s.ballMoving;
      // Only restart acquisition for a confirmed, moving address. Appearance
      // jitter while the ball is still must not flash the UI back to search.
      if (ball && this.repositioning && this.s.ballMoving) {
        const from={x:c.x,y:c.y};
        this.searchAgain();
        s.placementChange = {from,to:{x:ball.x,y:ball.y},t};
        s.found = ball;
        s.present = true;
        s.diameter = ball.diameter;
        s.guidance = "Ball placement moved · updating address before re-arming";
        return s;
      }
      if (s.present) this.missingSince = undefined;
      else this.missingSince ??= t;
      s.guidance = s.ballMoving ? "Ball moving · checking repositioning or launch" : s.present ? "Live detection · ball at address" : "Ball left address · checking for a launch";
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
    if (!this.started) {
      if (c.quick && this.missingSince !== undefined && t-this.missingSince > 500) this.searchAgain();
      return s;
    }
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
      if (this.gone >= 2) {
        if (c.quick && s.track.length < 3) this.searchAgain();
        else s.phase = "result";
      }
    }
    return s;
  }
}
