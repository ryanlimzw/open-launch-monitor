import { ball } from "./constants";
import { integrateDTL, type DTLTrajectory } from "./integrator";
import { projectState } from "./dtlProjection";
import type {
  Conditions,
  DTLCamera,
  DTLObservation,
  DTLParameters,
  DTLCovarianceBand,
  DTLProjection,
  DTLState,
  Point,
  Vec3,
} from "../types";

export type DTLClubGroup = "driver" | "wood" | "iron" | "wedge" | "chip" | "unknown";

export type DTLSolverInput = {
  observations: DTLObservation[];
  camera: DTLCamera;
  conditions: Conditions;
  clubGroup?: DTLClubGroup | string;
  initialPosition?: Vec3;
  initialGuess?: Partial<DTLParameters>;
  imageSigmaPx?: number;
  maxIterations?: number;
};

export type DTLSolverResult = DTLParameters & {
  parameters: DTLParameters;
  estimate: DTLParameters;
  predictions: DTLProjection[];
  pixelResiduals: Point[];
  residuals: number[];
  rmse: number;
  cost: number;
  iterations: number;
  starts: number;
  converged: boolean;
  carry: number | null;
  carryBand: DTLCovarianceBand;
  curveConfidence: number;
  trackedDuration: number;
  trackedDistance: number;
  estimatedTrackedDistance: number;
  preApex: boolean;
  trajectory: DTLTrajectory | null;
};

export const DTL_PARAMETER_BOUNDS = {
  speed: [5, 100],
  verticalLaunchAngle: [(-10 * Math.PI) / 180, (60 * Math.PI) / 180],
  horizontalLaunchAngle: [(-45 * Math.PI) / 180, (45 * Math.PI) / 180],
  spinRpm: [0, 12000],
  spinAxisTilt: [-Math.PI, Math.PI],
} as const;

const PARAMETER_NAMES = [
  "speed",
  "verticalLaunchAngle",
  "horizontalLaunchAngle",
  "spinRpm",
  "spinAxisTilt",
] as const;
const SCALES = [20, 0.35, 0.25, 4000, 1];
const HUBER_DELTA_PX = 4;
const DEFAULT_SIGMA_PX = 1;

export const DTL_CLUB_PRIORS: Record<DTLClubGroup, DTLParameters> = {
  driver: {
    speed: 63,
    verticalLaunchAngle: (12 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 2400,
    spinAxisTilt: 0,
  },
  wood: {
    speed: 54,
    verticalLaunchAngle: (14 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 3200,
    spinAxisTilt: 0,
  },
  iron: {
    speed: 39,
    verticalLaunchAngle: (19 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 6200,
    spinAxisTilt: 0,
  },
  wedge: {
    speed: 27,
    verticalLaunchAngle: (31 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 8500,
    spinAxisTilt: 0,
  },
  chip: {
    speed: 15,
    verticalLaunchAngle: (18 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 3500,
    spinAxisTilt: 0,
  },
  unknown: {
    speed: 40,
    verticalLaunchAngle: (18 * Math.PI) / 180,
    horizontalLaunchAngle: 0,
    spinRpm: 4500,
    spinAxisTilt: 0,
  },
};

const finite = (values: number[]) => values.every(Number.isFinite);
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

function clubPrior(group: DTLClubGroup | string | undefined) {
  if (!group) return DTL_CLUB_PRIORS.unknown;
  const normalized = group.toLowerCase();
  if (normalized.includes("driver")) return DTL_CLUB_PRIORS.driver;
  if (normalized.includes("wood")) return DTL_CLUB_PRIORS.wood;
  if (normalized.includes("wedge")) return DTL_CLUB_PRIORS.wedge;
  if (normalized.includes("iron")) return DTL_CLUB_PRIORS.iron;
  if (normalized.includes("chip") || normalized.includes("putt")) return DTL_CLUB_PRIORS.chip;
  return DTL_CLUB_PRIORS.unknown;
}

function clampParameters(parameters: DTLParameters): DTLParameters {
  return {
    speed: clamp(parameters.speed, ...DTL_PARAMETER_BOUNDS.speed),
    verticalLaunchAngle: clamp(
      parameters.verticalLaunchAngle,
      ...DTL_PARAMETER_BOUNDS.verticalLaunchAngle,
    ),
    horizontalLaunchAngle: clamp(
      parameters.horizontalLaunchAngle,
      ...DTL_PARAMETER_BOUNDS.horizontalLaunchAngle,
    ),
    spinRpm: clamp(parameters.spinRpm, ...DTL_PARAMETER_BOUNDS.spinRpm),
    spinAxisTilt: clamp(parameters.spinAxisTilt, ...DTL_PARAMETER_BOUNDS.spinAxisTilt),
  };
}

function vectorToParameters(vector: number[]): DTLParameters {
  return clampParameters({
    speed: vector[0],
    verticalLaunchAngle: vector[1],
    horizontalLaunchAngle: vector[2],
    spinRpm: vector[3],
    spinAxisTilt: vector[4],
  });
}

function parametersToScaled(parameters: DTLParameters) {
  return PARAMETER_NAMES.map((name, index) => parameters[name] / SCALES[index]);
}

function scaledToParameters(values: number[]) {
  return vectorToParameters(values.map((value, index) => value * SCALES[index]));
}

function initialState(parameters: DTLParameters, timestamp: number, position: Vec3): DTLState {
  const horizontal = Math.cos(parameters.verticalLaunchAngle);
  return {
    t: timestamp,
    position,
    velocity: [
      parameters.speed * horizontal * Math.sin(parameters.horizontalLaunchAngle),
      parameters.speed * horizontal * Math.cos(parameters.horizontalLaunchAngle),
      parameters.speed * Math.sin(parameters.verticalLaunchAngle),
    ],
  };
}

function spinFor(parameters: DTLParameters) {
  const axis: Vec3 = [Math.sin(parameters.spinAxisTilt), 0, Math.cos(parameters.spinAxisTilt)];
  return { rpm: parameters.spinRpm, axis, decaySeconds: Infinity };
}

type Simulation = {
  trajectory: DTLTrajectory;
  predictions: DTLProjection[];
};

function simulate(parameters: DTLParameters, input: DTLSolverInput): Simulation | null {
  const firstTimestamp = input.observations[0]?.timestamp;
  if (firstTimestamp === undefined || !Number.isFinite(firstTimestamp)) return null;
  const timestamps = input.observations.map((observation) => observation.timestamp);
  const trajectory = integrateDTL({
    initial: initialState(
      parameters,
      firstTimestamp,
      input.initialPosition ?? [0, 0, ball.radius],
    ),
    timestamps,
    conditions: input.conditions,
    spin: spinFor(parameters),
  });
  if (!trajectory) return null;
  const predictions: DTLProjection[] = [];
  for (let index = 0; index < input.observations.length; index += 1) {
    const state = trajectory.states[index];
    const observation = input.observations[index];
    if (!state || Math.abs(state.t - observation.timestamp) > 1e-7) return null;
    const projection = projectState(state, input.camera, observation.row ?? 0);
    if (!projection) return null;
    predictions.push(projection);
  }
  return { trajectory, predictions };
}

export function weightedHuberLoss(
  residualPx: number,
  confidence = 1,
  sigmaPx = DEFAULT_SIGMA_PX,
  robust = true,
) {
  if (!Number.isFinite(residualPx) || !Number.isFinite(confidence) || !Number.isFinite(sigmaPx)) {
    return Infinity;
  }
  const sigma = Math.max(0.25, sigmaPx);
  const weight = clamp(confidence, 0.05, 1);
  const absolute = Math.abs(residualPx);
  const loss = robust
    ? absolute <= HUBER_DELTA_PX
      ? 0.5 * absolute * absolute
      : HUBER_DELTA_PX * (absolute - 0.5 * HUBER_DELTA_PX)
    : 0.5 * absolute * absolute;
  return (weight * loss) / (sigma * sigma);
}

function observationResiduals(predictions: DTLProjection[], input: DTLSolverInput) {
  const values: number[] = [];
  const pixelResiduals: Point[] = [];
  for (let index = 0; index < predictions.length; index += 1) {
    const residual = {
      x: predictions[index].pixel.x - input.observations[index].pixel.x,
      y: predictions[index].pixel.y - input.observations[index].pixel.y,
    };
    pixelResiduals.push(residual);
    const sigma = Math.max(0.25, input.imageSigmaPx ?? DEFAULT_SIGMA_PX);
    values.push(residual.x / sigma, residual.y / sigma);
  }
  return { values, pixelResiduals };
}

function residualCost(
  pixelResiduals: Point[],
  input: DTLSolverInput,
  robust = true,
) {
  return pixelResiduals.reduce((sum, residual, index) => {
    const confidence = input.observations[index].confidence ?? 1;
    return (
      sum +
      weightedHuberLoss(residual.x, confidence, input.imageSigmaPx, robust) +
      weightedHuberLoss(residual.y, confidence, input.imageSigmaPx, robust)
    );
  }, 0);
}

type Evaluation = {
  parameters: DTLParameters;
  simulation: Simulation;
  rawResiduals: number[];
  pixelResiduals: Point[];
  cost: number;
};

function evaluate(parameters: DTLParameters, input: DTLSolverInput): Evaluation | null {
  const simulation = simulate(parameters, input);
  if (!simulation) return null;
  const residuals = observationResiduals(simulation.predictions, input);
  return {
    parameters,
    simulation,
    rawResiduals: residuals.values,
    pixelResiduals: residuals.pixelResiduals,
    cost: residualCost(residuals.pixelResiduals, input),
  };
}

function solveLinearSystem(matrix: number[][], vector: number[]) {
  const n = vector.length;
  const augmented = matrix.map((row, index) => [...row, vector[index]]);
  for (let column = 0; column < n; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < n; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (Math.abs(augmented[pivot][column]) < 1e-12) return null;
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column];
    for (let value = column; value <= n; value += 1) augmented[column][value] /= divisor;
    for (let row = 0; row < n; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      for (let value = column; value <= n; value += 1) {
        augmented[row][value] -= factor * augmented[column][value];
      }
    }
  }
  return augmented.map((row) => row[n]);
}

function numericalJacobian(evaluation: Evaluation, input: DTLSolverInput) {
  const base = parametersToScaled(evaluation.parameters);
  const jacobian = evaluation.rawResiduals.map(() => Array(PARAMETER_NAMES.length).fill(0));
  for (let column = 0; column < PARAMETER_NAMES.length; column += 1) {
    const step = 0.0005;
    const plus = [...base];
    const minus = [...base];
    plus[column] += step;
    minus[column] -= step;
    const plusEvaluation = evaluate(scaledToParameters(plus), input);
    const minusEvaluation = evaluate(scaledToParameters(minus), input);
    if (!plusEvaluation || !minusEvaluation) return null;
    for (let row = 0; row < evaluation.rawResiduals.length; row += 1) {
      jacobian[row][column] =
        (plusEvaluation.rawResiduals[row] - minusEvaluation.rawResiduals[row]) / (2 * step);
    }
  }
  return jacobian;
}

function weightedNormalEquations(
  evaluation: Evaluation,
  jacobian: number[][],
  lambda: number,
  input: DTLSolverInput,
) {
  const size = PARAMETER_NAMES.length;
  const normal = Array.from({ length: size }, () => Array(size).fill(0));
  const gradient = Array(size).fill(0);
  for (let row = 0; row < jacobian.length; row += 1) {
    const observationIndex = Math.floor(row / 2);
    const component = row % 2 === 0 ? evaluation.pixelResiduals[observationIndex].x : evaluation.pixelResiduals[observationIndex].y;
    const confidence = clamp(input.observations[observationIndex].confidence ?? 1, 0.05, 1);
    const huber = Math.abs(component) <= HUBER_DELTA_PX ? 1 : HUBER_DELTA_PX / Math.abs(component);
    const weight = confidence * huber;
    for (let column = 0; column < size; column += 1) {
      gradient[column] += weight * jacobian[row][column] * evaluation.rawResiduals[row];
      for (let other = 0; other < size; other += 1) {
        normal[column][other] += weight * jacobian[row][column] * jacobian[row][other];
      }
    }
  }
  for (let diagonal = 0; diagonal < size; diagonal += 1) {
    normal[diagonal][diagonal] += lambda * (normal[diagonal][diagonal] + 1);
  }
  return { normal, gradient };
}

type StartResult = { evaluation: Evaluation; iterations: number; converged: boolean; jacobian: number[][] | null };

function fitStart(start: DTLParameters, input: DTLSolverInput): StartResult | null {
  let evaluation = evaluate(start, input);
  if (!evaluation) return null;
  let lambda = 0.01;
  let converged = false;
  let jacobian: number[][] | null = null;
  const maxIterations = Math.max(1, Math.floor(input.maxIterations ?? 70));
  let iteration = 0;
  for (; iteration < maxIterations; iteration += 1) {
    jacobian = numericalJacobian(evaluation, input);
    if (!jacobian) break;
    const equations = weightedNormalEquations(evaluation, jacobian, lambda, input);
    const step = solveLinearSystem(
      equations.normal,
      equations.gradient.map((value) => -value),
    );
    if (!step || !finite(step)) break;
    const magnitude = Math.hypot(...step);
    if (magnitude < 1e-5) {
      converged = true;
      break;
    }
    const currentScaled = parametersToScaled(evaluation.parameters);
    const next = scaledToParameters(currentScaled.map((value, index) => value + step[index]));
    const nextEvaluation = evaluate(next, input);
    if (!nextEvaluation) {
      lambda *= 8;
      continue;
    }
    if (nextEvaluation.cost < evaluation.cost) {
      const improvement = evaluation.cost - nextEvaluation.cost;
      evaluation = nextEvaluation;
      lambda = Math.max(lambda / 3, 1e-8);
      if (improvement < 1e-7) {
        converged = true;
        break;
      }
    } else {
      lambda = Math.min(lambda * 5, 1e8);
    }
  }
  return { evaluation, iterations: iteration + 1, converged, jacobian };
}

function startParameters(input: DTLSolverInput) {
  const prior = clubPrior(input.clubGroup);
  const requested = clampParameters({
    ...prior,
    ...input.initialGuess,
  });
  const starts = [
    requested,
    prior,
    clampParameters({
      ...requested,
      speed: requested.speed * 0.78,
      verticalLaunchAngle: requested.verticalLaunchAngle - (5 * Math.PI) / 180,
      spinRpm: requested.spinRpm * 1.25,
    }),
    clampParameters({
      ...requested,
      speed: requested.speed * 1.2,
      verticalLaunchAngle: requested.verticalLaunchAngle + (5 * Math.PI) / 180,
      spinRpm: requested.spinRpm * 0.75,
    }),
  ];
  return starts;
}

function conservativeBand(
  carry: number | null,
  trackedDuration: number,
  preApex: boolean,
): DTLCovarianceBand {
  if (carry === null || !Number.isFinite(carry)) {
    return { low: 0, high: 0, halfWidth: 0, sigma: 0 };
  }
  // Carry is weakly constrained until the observed track passes the apex.
  // Make that evidence penalty explicit so uncertainty is monotonic with
  // track duration rather than merely proportional to the fitted carry.
  const durationFactor = clamp(2.5 / Math.max(trackedDuration, 0.25), 0.8, 3.5);
  const apexFactor = preApex ? 1.8 : 1;
  const halfWidth = Math.max(8, Math.abs(carry) * 0.35 * durationFactor * apexFactor);
  return { low: Math.max(0, carry - halfWidth), high: carry + halfWidth, halfWidth, sigma: halfWidth / 2 };
}

function curveConfidence(result: Evaluation, input: DTLSolverInput) {
  const xValues = input.observations.map((observation) => observation.pixel.x);
  const lateralEvidence = Math.min(1, (Math.max(...xValues) - Math.min(...xValues)) / 24);
  const quality = Math.exp(-result.cost / Math.max(1, input.observations.length * 10));
  return Math.max(0, Math.min(1, lateralEvidence * 0.65 * quality + quality * 0.1));
}

export function solveDTL(input: DTLSolverInput): DTLSolverResult | null {
  if (
    input.observations.length < 3 ||
    input.observations.some(
      (observation, index) =>
        !Number.isFinite(observation.timestamp) ||
        !finite([observation.pixel.x, observation.pixel.y]) ||
        (index > 0 && observation.timestamp <= input.observations[index - 1].timestamp),
    )
  ) {
    return null;
  }
  const results = startParameters(input)
    .map((start) => fitStart(start, input))
    .filter((result): result is StartResult => result !== null);
  if (results.length === 0) return null;
  const best = results.reduce((candidate, result) =>
    result.evaluation.cost < candidate.evaluation.cost ? result : candidate,
  );
  const { evaluation } = best;
  const trajectory = evaluation.simulation.trajectory;
  const lastState = trajectory.states[trajectory.states.length - 1];
  const firstObservation = input.observations[0];
  const lastObservation = input.observations[input.observations.length - 1];
  const trackedDuration = lastObservation.timestamp - firstObservation.timestamp;
  const trackedDistance = lastState
    ? Math.hypot(
        lastState.position[0] - (input.initialPosition ?? [0, 0, ball.radius])[0],
        lastState.position[1] - (input.initialPosition ?? [0, 0, ball.radius])[1],
      )
    : 0;
  const squaredError = evaluation.pixelResiduals.reduce(
    (sum, residual) => sum + residual.x ** 2 + residual.y ** 2,
    0,
  );
  const rmse = Math.sqrt(squaredError / Math.max(1, evaluation.pixelResiduals.length * 2));
  const parameters = evaluation.parameters;
  const preApex = Boolean(lastState && lastState.velocity[2] > 0);
  const result: DTLSolverResult = {
    ...parameters,
    parameters,
    estimate: parameters,
    predictions: evaluation.simulation.predictions,
    pixelResiduals: evaluation.pixelResiduals,
    residuals: evaluation.rawResiduals,
    rmse,
    cost: evaluation.cost,
    iterations: best.iterations,
    starts: results.length,
    converged: best.converged && Number.isFinite(rmse) && rmse <= 20,
    carry: trajectory.carry,
    carryBand: conservativeBand(trajectory.carry, trackedDuration, preApex),
    curveConfidence: curveConfidence(evaluation, input),
    trackedDuration,
    trackedDistance,
    estimatedTrackedDistance: trackedDistance,
    preApex,
    trajectory,
  };
  return result;
}

export const fitDTL = solveDTL;
export const solveDlt = solveDTL;

export function parameterBoundsContain(parameters: DTLParameters) {
  return PARAMETER_NAMES.every((name, index) => {
    const [low, high] = Object.values(DTL_PARAMETER_BOUNDS)[index];
    return Number.isFinite(parameters[name]) && parameters[name] >= low && parameters[name] <= high;
  });
}

export const dtlSolverConstants = {
  huberDeltaPx: HUBER_DELTA_PX,
  defaultSigmaPx: DEFAULT_SIGMA_PX,
  scales: [...SCALES],
};
