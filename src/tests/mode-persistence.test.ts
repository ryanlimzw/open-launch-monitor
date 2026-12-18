import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { all, clear, normalizeShot, save } from "../storage/database";
import { csv } from "../storage/export";
import type { Shot } from "../types";

const legacy = {
  id: "legacy",
  session: "test",
  date: "2026-01-01",
  camera: "Camera",
  w: 800,
  h: 450,
  club: "Driver",
  c: { x: 0, y: 0, target: 0, quick: false },
  env: { rho: 1.225, elevation: 0, wind: 0, cross: 0, firmness: 0.4 },
  status: { clubSpeed: null, holdMs: 0, present: false, stable: false, light: 1, fps: 60, track: [], phase: "result", audio: null },
  original: [],
  launch: null,
  flight: null,
  confidence: 0,
  warnings: [],
  spin: null,
  adjust: 0,
  edited: false,
} as unknown as Shot;
describe("shot mode compatibility", () => {
  it("normalizes missing and invalid modes to Side-On", () => {
    expect(normalizeShot(legacy).cameraMode).toBe("side-on");
    expect(normalizeShot({ ...legacy, cameraMode: "bad" as never }).cameraMode).toBe("side-on");
  });
  it("round-trips DTL and includes it in CSV", async () => {
    await clear();
    const shot = { ...legacy, cameraMode: "dtl" } as Shot;
    await save(shot);
    expect((await all())[0].cameraMode).toBe("dtl");
    expect(csv([shot])).toContain("Portrait DTL");
    await clear();
  });
});
