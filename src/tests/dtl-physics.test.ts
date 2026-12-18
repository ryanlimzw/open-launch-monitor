import { describe, expect, it } from "vitest";
import { ambient, type DTLCamera, type DTLState } from "../types";
import {
  horizonPixelY,
  observationTimestamp,
  projectCameraPoint,
  projectState,
} from "../physics/dtlProjection";
import { integrateDTL } from "../physics/integrator";

const camera: DTLCamera = {
  center: [0, -2.4, 0.9],
  yaw: 0,
  pitch: (10 * Math.PI) / 180,
  roll: 0,
  width: 1080,
  height: 1920,
  focalLength: 1272,
  cx: 540,
  cy: 960,
  distortion: { k1: 0, k2: 0 },
  rollingShutterMs: 8,
};

describe("DTL physics tracer", () => {
  it("integrates a synthetic launch at exact timestamps and projects it through landing", () => {
    const initial: DTLState = {
      t: 0,
      position: [0, 0, 0.021335],
      velocity: [0, 43.494, 14.976],
    };
    const timestamps = [0, 0.013, 0.041, 0.095, 0.18, 0.31, 0.47, 0.68, 0.93];
    const result = integrateDTL({
      initial,
      timestamps,
      conditions: ambient,
      spin: { rpm: 5500, axis: [0.98481, 0.05653, -0.16419], decaySeconds: Infinity },
      maxLandingSeconds: 30,
    });
    expect(result?.landing).not.toBeNull();
    expect(result?.states.map((state) => state.t)).toEqual(timestamps);
    const projection = projectState(result!.states[3], camera, 960);
    expect(Number.isFinite(projection?.pixel.x)).toBe(true);
    expect(projection?.timestamp).toBeCloseTo(0.099, 6);
    expect(projection?.depth).toBeGreaterThan(0);
    expect(result!.carry).toBeGreaterThan(60);
  });

  it("rejects invalid depth and invalid observation rows", () => {
    expect(projectCameraPoint([0, 1, 0], camera)).toBeNull();
    expect(observationTimestamp(1, -1, camera)).toBeNull();
    expect(
      projectState({ t: 0, position: [0, -4, 0], velocity: [0, 1, 1] }, camera),
    ).toBeNull();
  });

  it("exposes the configured horizon and rolling-shutter timing", () => {
    expect(horizonPixelY(camera)).toBeCloseTo(1184.3, 1);
    expect(observationTimestamp(2, 1920, camera)).toBeCloseTo(2.008, 6);
  });
});
