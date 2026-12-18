import { describe, it, expect } from "vitest";
import { initial, ambient, blank, type Candidate, type Shot } from "../types";
import { scale, valid, plane } from "../calibration/projection";
import { Detector } from "../vision/detector";
import { synthetic } from "../vision/synthetic";
import { score } from "../vision/candidates";
import { Kalman, select } from "../tracking/graph";
import { measure, fit, angles } from "../tracking/measurement";
import { flight } from "../physics/flight";
import { convert } from "../units";
import { imagePoint } from "../rendering/coordinates";
import { all, save, clear, get, set } from "../storage/database";
import { csv } from "../storage/export";
import "fake-indexeddb/auto";
const c = { ...initial, x: 150, y: 350, diameter: 15 };
function run(scene: string, sign = 1) {
  const cfg = { ...c, sign, x: sign === 1 ? 150 : 650 },
    d = new Detector(cfg);
  for (let i = -16; i < 22; i++) {
    if (i === -4) d.arm(cfg);
    d.process(synthetic(i, ((i + 20) * 1000) / 60, sign, scene));
  }
  return { s: d.s, a: measure(d.s, cfg) };
}
const point = (x: number, t: number): Candidate => ({
  x,
  y: 350,
  t,
  score: 0.95,
  size: 15,
  blur: 0,
});
describe("projection and timing", () => {
  it("uses irregular media timestamps in seconds", () =>
    expect(fit([0, 0.016, 0.051], [0, 0.32, 1.02]).slope).toBeCloseTo(20));
  it("separates unresolved direction from zero", () => {
    expect(angles(10, 10, null)).toMatchObject({ angle: 45, direction: null });
    expect(angles(10, 0, -10).direction).toBeCloseTo(-45);
  });
  it("rejects invalid scales and geometry", () => {
    expect(valid(c)).toBe(true);
    for (const x of [
      { distance: 20 },
      { height: NaN },
      { diameter: 0 },
      { marker: -1 },
    ])
      expect(valid({ ...c, ...x })).toBe(false);
    expect(scale({ ...c, ends: [c, { x: 450, y: 350 }] })).toBe(1000);
    expect(plane({ x: c.x + scale(c), y: c.y }, c).x).toBeCloseTo(1);
  });
  it.each([
    [400, 200],
    [200, 400],
  ])("maps scaled canvas at %i by %i", (width, height) => {
    expect(
      imagePoint(
        width / 2 + 5,
        height / 4 + 10,
        { top: 10, left: 5, width, height },
        width * 2,
        height * 2,
      ),
    ).toEqual({ x: width, y: height / 2 });
  });
});
describe("tracking", () => {
  it("favours high contrast round candidates", () =>
    expect(score(150, 240, 1, 1, 110)).toBeGreaterThan(
      score(35, 180, 0.4, 0.7, 20),
    ));
  it("skips gaps and rejects reversals", () => {
    expect(
      select(
        [
          [point(190, 10)],
          [point(230, 20)],
          [],
          [point(310, 40), point(180, 40)],
        ],
        c,
      ).path.map((p) => p.x),
    ).toEqual([190, 230, 310]);
  });
  it("predicts and corrects velocity", () => {
    const k = new Kalman(0);
    for (let i = 1; i < 10; i++) k.update(10 * i, 0.02);
    expect(k.v).toBeCloseTo(500, -1);
    expect(k.update(100, 0.02)).toBeCloseTo(100, 0);
  });
  it.each([1, -1])("tracks pixels in direction %i", (sign) => {
    const { s, a } = run("Launch", sign);
    expect(s.phase).toBe("result");
    expect(s.track.length).toBeGreaterThan(6);
    expect(a.launch?.speed).toBeGreaterThan(8);
    expect(a.launch?.direction).toBeNull();
  });
  it.each(["Stationary", "Practice swing"])(
    "rejects %s even with audio",
    (scene) => expect(run(scene).s.phase).toBe("armed"),
  );
  it("bridges short occlusion", () =>
    expect(run("Occlusion").a.launch).not.toBeNull());
  it("rejects blur", () => expect(run("Blur").a.launch).toBeNull());
  it("rejects empty, duplicate, poor and manual evidence", () => {
    const track = [point(160, 0), point(180, 10), point(200, 20)];
    for (const a of [
      blank,
      { ...blank, track, fps: 5 },
      { ...blank, track: track.map((p) => ({ ...p, t: 0 })), fps: 60 },
      { ...blank, track: track.map((p) => ({ ...p, manual: true })), fps: 60 },
    ])
      expect(measure(a, c).launch).toBeNull();
  });
});
describe("physics and storage", () => {
  it("matches vacuum time and distance, handles drag and wind", () => {
    const l = angles(30, 20, 0),
      vac = flight(l, { ...ambient, rho: 0 })!,
      drag = flight(l, ambient)!;
    expect(vac.time).toBeCloseTo(40 / 9.80665, 4);
    expect(vac.carry).toBeCloseTo(vac.time * 30);
    expect(drag.carry).toBeLessThan(vac.carry);
    expect(flight(l, { ...ambient, cross: 6 })!.offline).toBeGreaterThan(0);
    expect(flight({ ...l, speed: NaN }, ambient)).toBeNull();
  });
  it("converts SI correctly", () => {
    expect(convert(1, false, true)).toBeCloseTo(2.237);
    expect(convert(1, false)).toBeCloseTo(1.094);
  });
  it("saves, reloads, exports and clears", async () => {
    const { s, a } = run("Launch");
    const row: Shot = {
      id: "a",
      session: "test",
      date: "now",
      camera: "Synthetic",
      cameraMode: "side-on",
      club: "Driver",
      w: 800,
      h: 450,
      c,
      env: ambient,
      status: s,
      original: s.track,
      ...a,
      flight: flight(a.launch!, ambient),
      spin: null,
      adjust: 0,
      edited: false,
    };
    await save(row);
    await set("camera", c);
    expect(await all()).toEqual([row]);
    expect(csv([row])).toContain("Unavailable");
    await clear();
    expect(await all()).toEqual([]);
    expect(await get("camera")).toBeUndefined();
  });
});
it("will not arm on an empty address point", () => {
  const d = new Detector({ ...c, x: 500 });
  for (let i = 0; i < 16; i++) d.process(synthetic(-12, i * 17));
  d.arm({ ...c, x: 500 });
  expect(d.s.phase).toBe("waiting");
});
it("suppresses direction without enough diameter change", () => {
  const track = Array.from({ length: 7 }, (_, i) => ({
    ...point(200 + i * 50, i * 16),
    size: 30,
    y: 330 - i * 15,
  }));
  expect(
    measure({ ...blank, fps: 62.5, track }, { ...c, diameter: 30 }).launch
      ?.direction,
  ).toBeNull();
});
it("persists no numeric estimate when audio alone fires", () => {
  expect(measure({ ...blank, audio: 100, fps: 60 }, c).launch).toBeNull();
});
describe("hands-free practice", () => {
  it("requires two seconds of consistent evidence and resets on gaps, movement or departure", () => {
    const d = new Detector(c),
      f = synthetic(-30, 0);
    const sample = (t: number) => d.process({ ...f, t }).holdMs;
    for (let t = 0; t < 2000; t += 100) expect(sample(t)).toBeLessThan(2000);
    expect(sample(2000)).toBe(2000);
    expect(sample(3500)).toBe(0);
    expect(sample(3600)).toBe(100);
    const shifted = synthetic(-30, 3700);
    shifted.pixels.copyWithin(12, 0);
    expect(d.process(shifted).holdMs).toBe(0);
    expect(d.process(synthetic(3, 3800)).holdMs).toBe(0);
    expect(sample(3900)).toBe(0);
  });
  it("supports consecutive shots with the same calibration", () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const d = new Detector(c),
        f = synthetic(-30, 0);
      for (let t = 0; t <= 3200; t += 100) d.process({ ...f, t });
      expect(d.s.holdMs).toBe(2000);
      d.arm(c);
      for (let i = -5; i < 21; i++)
        d.process(synthetic(i, 4000 + (i * 1000) / 60));
      expect(d.s.phase).toBe("result");
      expect(measure(d.s, c).launch).not.toBeNull();
    }
  });
});

import { FrameCycle } from "../camera/frameCycle";
describe("worker response order", () => {
  it("ignores a delayed ready frame delivered after Arm and completes the demo", () => {
    const cycle = new FrameCycle(),
      d = new Detector(c);
    const frame = synthetic(-30, 0);
    for (let i = 0; i < 15; i++) d.process({ ...frame, t: 20 * i });
    const pending = { revision: cycle.revision, status: structuredClone(d.s) };
    expect(pending.status.phase).toBe("waiting");
    expect(pending.status.stable).toBe(true);
    cycle.advance();
    d.arm(c);
    expect(cycle.receive(pending)).toBeNull();
    for (let i = -20; i <= 20; i++) {
      const reply = cycle.receive({
        revision: cycle.revision,
        status: d.process(synthetic(i, 1000 + (i * 1000) / 60)),
      });
      expect(["armed", "tracking", "result"]).toContain(reply?.phase);
    }
    expect(d.s.phase).toBe("result");
    expect(measure(d.s, c).launch).not.toBeNull();
  });
  it("refuses an empty arm, does not impose a stability gate, and drops replies after reset", () => {
    const d = new Detector(c),
      cycle = new FrameCycle();
    d.arm(c);
    const frame = synthetic(-30, 0);
    expect(d.process(frame).phase).toBe("waiting");
    for (let i = 1; i < 16; i++) d.process({ ...frame, t: 20 * i });
    d.arm(c);
    const moved = {
      revision: cycle.revision,
      status: d.process({
        ...frame,
        t: 350,
        pixels: new Uint8ClampedArray(frame.pixels.length),
      }),
    };
    expect(cycle.receive(moved)?.phase).not.toBe("moved");
    cycle.advance();
    expect(cycle.receive(moved)).toBeNull();
  });
});
import { derived, readClub } from "../metrics";
import { inspectBall } from "../vision/address";
describe("monitor dashboard", () => {
  it("decodes supported markings without guessing unknown models", () => {
    expect(readClub("52°")).toBe("52° Wedge");
    expect(readClub("7")).toBe("7 Iron");
    expect(readClub("3W")).toBe("3 Wood");
    expect(readClub("12")).toBeNull();
    expect(readClub("SM10")).toBeNull();
  });
  it("rejects multiple balls", () => {
    const f = synthetic(-30, 0);
    expect(inspectBall(f, c, 15)).toBe("");

    for (let y = 342; y < 358; y++)
      f.pixels.copyWithin(
        (800 * y + 171) * 4,
        (800 * y + 141) * 4,
        (800 * y + 159) * 4,
      );
    expect(inspectBall(f, c, 15)).toContain("one ball");
    expect(inspectBall(f, initial, 0)).toContain("one ball");
  });
  it("tracks a yellow ball through launch and estimates pre-impact speed independently", () => {
    const cfg = { ...c },
      d = new Detector(cfg);
    for (let i = -20; i <= 24; i++) {
      if (i === -6) d.arm(cfg);
      d.process(synthetic(i, 1000 + (i * 1000) / 60, 1, "Launch", true));
    }
    const a = measure(d.s, cfg);
    expect(d.s.phase).toBe("result");
    expect(a.launch).not.toBeNull();
    expect(d.s.clubSpeed).toBeCloseTo(6.9, 0);
    const row = {
      ...a,
      status: d.s,
      flight: flight(a.launch!, ambient),
    } as Shot;
    const x = derived(row);
    expect(x.smash).toBeGreaterThan(1);
    expect(x.total).toBeCloseTo(row.flight!.carry + row.flight!.roll);
    expect(derived({ ...row, edited: true }).smash).toBeNull();
    expect(
      derived({ ...row, status: { ...d.s, clubSpeed: null } }).club,
    ).toBeNull();
  });
});
describe("quick start", () => {
  it.each([
    [250, 250, 250],
    [5, 5, 5],
    [240, 60, 40],
    [30, 40, 245],
    [240, 100, 170],
    [247, 246, 15],
  ])("finds and tracks RGB %i %i %i without a preset", (r, g, b) => {
    const cfg = { ...initial, quick: true, height: 0, distance: 0 };
    const find = new Detector(cfg);
    function sample(i: number, t: number) {
      const f = synthetic(i, t);
      for (let k = 0; k < f.pixels.length; k += 4)
        if (f.pixels[k] === 251) {
          f.pixels[k] = r;
          f.pixels[k + 1] = g;
          f.pixels[k + 2] = b;
        }
      return f;
    }
    const f = sample(-30, 0);
    for (let i = 0; i < 20; i++) find.process({ ...f, t: i * 20 });
    expect(find.s.found?.x).toBeCloseTo(150, -1);
    const d = new Detector({ ...cfg, ...find.s.found });
    for (let i = 0; i <= 35; i++) d.process({ ...f, t: i * 100 });
    expect(d.s.present).toBe(true);
    expect(d.s.readyToArm).toBe(true);
    d.arm(d.c);
    for (let i = -6; i <= 21; i++) d.process(sample(i, 4000 + (i * 1000) / 60));
    expect(measure(d.s, d.c).launch?.direction).toBeNull();
  });
});
