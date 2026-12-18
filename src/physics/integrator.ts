import { aerodynamicAcceleration, ball } from "./constants";
import type { Conditions, DTLSpin, DTLState, Vec3 } from "../types";

export type DTLIntegrationInput = {
  initial: DTLState;
  timestamps: number[];
  conditions: Conditions;
  spin?: DTLSpin;
  maxLandingSeconds?: number;
};

export type DTLTrajectory = {
  states: DTLState[];
  landing: DTLState | null;
  carry: number | null;
  offline: number | null;
  apex: number;
  time: number | null;
  roll: number | null;
};

const validState = (state: DTLState) =>
  Number.isFinite(state.t) &&
  [...state.position, ...state.velocity].every(Number.isFinite);

const add = (a: Vec3, b: Vec3, scale = 1): Vec3 =>
  a.map((value, index) => value + b[index] * scale) as Vec3;

const weighted = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, dt: number): Vec3 =>
  a.map(
    (value, index) =>
      (value + 2 * b[index] + 2 * c[index] + d[index]) * (dt / 6),
  ) as Vec3;

function derivative(state: DTLState, input: DTLIntegrationInput, elapsed: number) {
  const acceleration = aerodynamicAcceleration(
    state.velocity,
    input.conditions,
    input.spin,
    elapsed,
  );
  return acceleration && { position: state.velocity, velocity: acceleration };
}

function step(
  state: DTLState,
  dt: number,
  input: DTLIntegrationInput,
  elapsed: number,
): DTLState | null {
  const k1 = derivative(state, input, elapsed);
  const s2 =
    k1 && {
      t: state.t + dt / 2,
      position: add(state.position, k1.position, dt / 2),
      velocity: add(state.velocity, k1.velocity, dt / 2),
    };
  const k2 = s2 && derivative(s2, input, elapsed + dt / 2);
  const s3 =
    k2 && {
      t: state.t + dt / 2,
      position: add(state.position, k2.position, dt / 2),
      velocity: add(state.velocity, k2.velocity, dt / 2),
    };
  const k3 = s3 && derivative(s3, input, elapsed + dt / 2);
  const s4 =
    k3 && {
      t: state.t + dt,
      position: add(state.position, k3.position, dt),
      velocity: add(state.velocity, k3.velocity, dt),
    };
  const k4 = s4 && derivative(s4, input, elapsed + dt);
  if (!k1 || !k2 || !k3 || !k4) return null;
  return {
    t: state.t + dt,
    position: add(state.position, weighted(k1.position, k2.position, k3.position, k4.position, dt)),
    velocity: add(state.velocity, weighted(k1.velocity, k2.velocity, k3.velocity, k4.velocity, dt)),
  };
}

function interpolateGround(a: DTLState, b: DTLState): DTLState {
  const fraction = a.position[2] / (a.position[2] - b.position[2]);
  return {
    t: a.t + (b.t - a.t) * fraction,
    position: a.position.map(
      (value, index) => value + (b.position[index] - value) * fraction,
    ) as Vec3,
    velocity: a.velocity.map(
      (value, index) => value + (b.velocity[index] - value) * fraction,
    ) as Vec3,
  };
}

export function integrateDTL(input: DTLIntegrationInput): DTLTrajectory | null {
  const { initial, timestamps, conditions } = input;
  const invalidInput =
    !validState(initial) ||
    initial.position[2] <= 0 ||
    ![
      conditions.rho,
      conditions.elevation,
      conditions.wind,
      conditions.cross,
      conditions.firmness,
    ].every(Number.isFinite) ||
    conditions.rho < 0 ||
    timestamps.some(
      (t, i) =>
        !Number.isFinite(t) ||
        t < initial.t ||
      (i > 0 && t <= timestamps[i - 1]),
    );
  if (invalidInput) {
    return null;
  }
  const states = [initial];
  let current = initial;
  let apex = initial.position[2];
  for (const timestamp of timestamps) {
    if (timestamp === current.t) continue;
    const next = step(current, timestamp - current.t, input, current.t - initial.t);
    if (!next) {
      return null;
    }
    states.push(next);
    current = next;
    apex = Math.max(apex, current.position[2]);
  }
  const maxLandingSeconds = input.maxLandingSeconds ?? 30;
  if (!Number.isFinite(maxLandingSeconds) || maxLandingSeconds <= 0) {
    return null;
  }
  let previous = current;
  let landing: DTLState | null = previous.position[2] <= 0 ? previous : null;
  while (!landing && current.t - initial.t < maxLandingSeconds) {
    const dt = Math.min(ball.dt, maxLandingSeconds - (current.t - initial.t));
    const next = step(current, dt, input, current.t - initial.t);
    if (!next) {
      return null;
    }
    apex = Math.max(apex, next.position[2]);
    if (next.position[2] <= 0) landing = interpolateGround(previous, next);
    previous = current = next;
  }
  const roll = landing
    ? (conditions.firmness ** 2 * landing.velocity[1] ** 2) / (2 * ball.g * 0.65)
    : null;
  return {
    states,
    landing,
    carry: landing?.position[1] ?? null,
    offline: landing?.position[0] ?? null,
    apex,
    time: landing ? landing.t - initial.t : null,
    roll,
  };
}
