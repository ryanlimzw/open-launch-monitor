import { describe, expect, it } from "vitest";
import { ball } from "../physics/constants";
import { integrateDTL } from "../physics/integrator";
import { parameterBoundsContain, solveDTL, weightedHuberLoss } from "../physics/dtlSolver";
import { projectState } from "../physics/dtlProjection";
import { ambient, type DTLCamera, type DTLObservation, type DTLParameters, type DTLState } from "../types";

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

const truth: DTLParameters = {
  speed: 43.5,
  verticalLaunchAngle: (18 * Math.PI) / 180,
  horizontalLaunchAngle: (3 * Math.PI) / 180,
  spinRpm: 5200,
  spinAxisTilt: 0.2,
};

function launchState(parameters: DTLParameters): DTLState {
  const horizontal = Math.cos(parameters.verticalLaunchAngle);
  return {
    t: 0,
    position: [0, 0, ball.radius],
    velocity: [
      parameters.speed * horizontal * Math.sin(parameters.horizontalLaunchAngle),
      parameters.speed * horizontal * Math.cos(parameters.horizontalLaunchAngle),
      parameters.speed * Math.sin(parameters.verticalLaunchAngle),
    ],
  };
}

function syntheticObservations(): DTLObservation[] {
  const timestamps = [0, 0.04, 0.09, 0.16, 0.25, 0.37, 0.52, 0.7, 0.92, 1.15, 1.4];
  const trajectory = integrateDTL({
    initial: launchState(truth),
    timestamps,
    conditions: ambient,
    spin: {
      rpm: truth.spinRpm,
      axis: [Math.sin(truth.spinAxisTilt), 0, Math.cos(truth.spinAxisTilt)],
      decaySeconds: Infinity,
    },
  });
  if (!trajectory) throw new Error("synthetic trajectory failed");
  return timestamps.map((timestamp, index) => {
    const projection = projectState(trajectory.states[index], camera, 960);
    if (!projection) throw new Error("synthetic projection failed");
    const noise = index % 2 === 0 ? 0.35 : -0.25;
    return {
      timestamp,
      confidence: index === 7 ? 0.8 : 1,
      pixel: { x: projection.pixel.x + noise, y: projection.pixel.y - noise / 2 },
    };
  });
}

describe("bounded DTL solver", () => {
  it("recovers a noisy synthetic five-parameter track through the real forward model", () => {
    const result = solveDTL({
      observations: syntheticObservations().slice(0, 10),
      camera,
      conditions: ambient,
      clubGroup: "iron",
    });

    expect(result).not.toBeNull();
    expect(result?.converged).toBe(true);
    expect(parameterBoundsContain(result!.parameters)).toBe(true);
    expect(result!.speed).toBeCloseTo(truth.speed, 0);
    expect(result!.verticalLaunchAngle).toBeCloseTo(truth.verticalLaunchAngle, 1);
    expect(result!.horizontalLaunchAngle).toBeCloseTo(truth.horizontalLaunchAngle, 1);
    expect(result!.spinRpm).toBeCloseTo(truth.spinRpm, -2);
    expect(result!.rmse).toBeLessThan(2);
    expect(result!.trackedDuration).toBeCloseTo(1.15, 8);
    expect(result!.estimatedTrackedDistance).toBeGreaterThan(35);
  });

  it("returns complete diagnostics and widens carry uncertainty for short evidence", () => {
    const observations = syntheticObservations();
    const short = solveDTL({ observations: observations.slice(0, 4), camera, conditions: ambient });
    const long = solveDTL({ observations, camera, conditions: ambient });

    expect(short).not.toBeNull();
    expect(long).not.toBeNull();
    expect(long).toMatchObject({
      carryBand: expect.objectContaining({ low: expect.any(Number), high: expect.any(Number) }),
      curveConfidence: expect.any(Number),
      trackedDuration: expect.any(Number),
      estimatedTrackedDistance: expect.any(Number),
      rmse: expect.any(Number),
      converged: expect.any(Boolean),
    });
    expect(short!.preApex).toBe(true);
    expect(short!.carryBand.halfWidth).toBeGreaterThan(long!.carryBand.halfWidth);
  });

  it("uses confidence-aware Huber loss to limit a known pixel outlier", () => {
    const residual = 20;
    expect(weightedHuberLoss(residual, 1, 1, true)).toBeLessThan(
      weightedHuberLoss(residual, 1, 1, false),
    );
  });
});
