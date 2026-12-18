import { ambient, type DTLCamera, type DTLObservation, type DTLParameters, type Vec3 } from "../types";
import { ball } from "./constants";
import { projectState } from "./dtlProjection";
import { integrateDTL } from "./integrator";
import { DTL_CLUB_PRIORS, type DTLClubGroup } from "./dtlSolver";

export const SYNTHETIC_FLIGHT_NAMES = ["chip", "ironFade", "driverDraw", "wedge"] as const;
export type SyntheticFlightName = (typeof SYNTHETIC_FLIGHT_NAMES)[number];

export const syntheticCamera: DTLCamera = {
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

export const syntheticTimestamps = [
  0, 0.017, 0.036, 0.052, 0.071, 0.091, 0.114, 0.139, 0.166, 0.195, 0.227, 0.261,
  0.298, 0.337, 0.379, 0.423, 0.471, 0.5, 0.519, 0.57, 0.624, 0.681, 0.741, 0.804,
  0.87, 0.939, 1.012, 1.087, 1.165, 1.246, 1.33, 1.417, 1.5, 1.59, 1.683, 1.779,
  1.878, 1.98, 2.085, 2.193, 2.304, 2.418, 2.5, 2.535, 2.655, 2.778, 2.904, 3.033,
  3.165, 3.3, 3.437, 3.5,
] as const;

export const syntheticFlights: Record<
  SyntheticFlightName,
  { clubGroup: DTLClubGroup; parameters: DTLParameters; seed: number }
> = {
  chip: {
    clubGroup: "chip",
    parameters: {
      ...DTL_CLUB_PRIORS.chip,
      horizontalLaunchAngle: (-1.5 * Math.PI) / 180,
      spinAxisTilt: 0.12,
    },
    seed: 0x13579bdf,
  },
  ironFade: {
    clubGroup: "iron",
    parameters: {
      ...DTL_CLUB_PRIORS.iron,
      horizontalLaunchAngle: (2.5 * Math.PI) / 180,
      spinAxisTilt: -0.18,
    },
    seed: 0x2468ace1,
  },
  driverDraw: {
    clubGroup: "driver",
    parameters: {
      ...DTL_CLUB_PRIORS.driver,
      horizontalLaunchAngle: (-3 * Math.PI) / 180,
      spinAxisTilt: 0.25,
    },
    seed: 0x31415926,
  },
  wedge: {
    clubGroup: "wedge",
    parameters: {
      ...DTL_CLUB_PRIORS.wedge,
      horizontalLaunchAngle: (1.25 * Math.PI) / 180,
      spinAxisTilt: -0.1,
    },
    seed: 0x27182818,
  },
};

export type SyntheticFixtureOptions = {
  timestamps?: readonly number[];
  noisePx?: number;
  droppedIndices?: readonly number[];
  cutoffSeconds?: number;
  seed?: number;
  row?: number;
};

export type SyntheticFixture = {
  name: SyntheticFlightName;
  clubGroup: DTLClubGroup;
  parameters: DTLParameters;
  camera: DTLCamera;
  conditions: typeof ambient;
  timestamps: number[];
  idealObservations: DTLObservation[];
  observations: DTLObservation[];
};

function launchState(parameters: DTLParameters): { t: number; position: Vec3; velocity: Vec3 } {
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

function seededUnit(seed: number) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

function withCutoff(timestamps: readonly number[], cutoffSeconds?: number) {
  if (cutoffSeconds === undefined) return [...timestamps];
  if (!Number.isFinite(cutoffSeconds) || cutoffSeconds < 0) {
    throw new Error("Synthetic cutoff must be finite and non-negative");
  }
  return [...new Set([...timestamps.filter((timestamp) => timestamp <= cutoffSeconds), cutoffSeconds])].sort(
    (a, b) => a - b,
  );
}

export function generateSyntheticFlight(
  name: SyntheticFlightName,
  options: SyntheticFixtureOptions = {},
): SyntheticFixture {
  const definition = syntheticFlights[name];
  if (!definition) throw new Error(`Unknown synthetic flight: ${name}`);
  const timestamps = withCutoff(options.timestamps ?? syntheticTimestamps, options.cutoffSeconds);
  const trajectory = integrateDTL({
    initial: launchState(definition.parameters),
    timestamps,
    conditions: ambient,
    spin: {
      rpm: definition.parameters.spinRpm,
      axis: [Math.sin(definition.parameters.spinAxisTilt), 0, Math.cos(definition.parameters.spinAxisTilt)],
      decaySeconds: Infinity,
    },
  });
  if (!trajectory) throw new Error(`Synthetic trajectory failed: ${name}`);

  const random = seededUnit(options.seed ?? definition.seed);
  const noisePx = options.noisePx ?? 0;
  if (!Number.isFinite(noisePx) || noisePx < 0) throw new Error("Synthetic noise must be finite and non-negative");
  const row = options.row ?? 0;
  const idealObservations = timestamps.map((timestamp, index) => {
    const projection = projectState(trajectory.states[index], syntheticCamera, row);
    if (!projection) throw new Error(`Synthetic projection failed: ${name} at ${timestamp}`);
    return {
      timestamp,
      confidence: 1,
      row,
      pixel: { ...projection.pixel },
    };
  });
  const dropped = new Set(options.droppedIndices ?? []);
  const observations = idealObservations
    .filter((_, index) => !dropped.has(index))
    .map((observation) => ({
      ...observation,
      pixel: {
        x: observation.pixel.x + (random() * 2 - 1) * noisePx,
        y: observation.pixel.y + (random() * 2 - 1) * noisePx,
      },
    }));

  return {
    name,
    clubGroup: definition.clubGroup,
    parameters: { ...definition.parameters },
    camera: syntheticCamera,
    conditions: ambient,
    timestamps: observations.map((observation) => observation.timestamp),
    idealObservations,
    observations,
  };
}
