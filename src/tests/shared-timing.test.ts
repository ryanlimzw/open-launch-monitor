import { describe, expect, it } from "vitest";
import { processRecordedFrames } from "../camera/recordedFrames";
import { DEFAULT_PREFERENCES, readPreferences } from "../settings/preferences";
import type { Frame } from "../types";

const frame = (t: number): Frame => ({ camera: "recording", t, w: 1, h: 1, pixels: new Uint8ClampedArray(4), audio: 0 });

describe("shared timing", () => {
  it("enumerates every recorded frame in order without a scheduler", () => {
    const seen: number[] = [];
    expect(processRecordedFrames([frame(0), frame(37), frame(119)], f => seen.push(f.t))).toBe(3);
    expect(seen).toEqual([0, 37, 119]);
  });

  it("defaults and validates rolling-shutter readout", () => {
    expect(DEFAULT_PREFERENCES.rollingShutterMs).toBe(0);
    expect(readPreferences({ rollingShutterMs: 4.5 }).rollingShutterMs).toBe(4.5);
    expect(readPreferences({ rollingShutterMs: -1 }).rollingShutterMs).toBe(0);
    expect(readPreferences({ rollingShutterMs: Number.NaN }).rollingShutterMs).toBe(0);
    expect(readPreferences({ rollingShutterMs: Infinity }).rollingShutterMs).toBe(0);
  });
});
