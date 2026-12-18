import type { Conditions, DTLSpin, Vec3 } from "../types";

// Fixed timestep (s), gravity (m/s²), mass (kg), drag coefficient (unitless), radius (m)
export const ball = {
  dt: 0.005,
  g: 9.80665,
  mass: 0.04593,
  cd: 0.28,
  radius: 0.021335,
};

export function airDensity(e: Conditions) {
  return e.rho * Math.exp(-e.elevation / 8500);
}

export function dragConstant(e: Conditions, cd = ball.cd) {
  return (0.5 * airDensity(e) * cd * Math.PI * ball.radius ** 2) / ball.mass;
}

export function spinFactor(speed: number, rpm: number) {
  return (ball.radius * (rpm * 2 * Math.PI) / 60) / speed;
}

export function spinCoefficients(speed: number, rpm: number) {
  const s = spinFactor(speed, rpm);
  return { s, cd: ball.cd + 0.1005 * s, cl: 1.1219 * s };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function unit(v: Vec3): Vec3 | null {
  const length = Math.hypot(...v);
  return Number.isFinite(length) && length > 0
    ? (v.map((x) => x / length) as Vec3)
    : null;
}

export function aerodynamicAcceleration(
  velocity: Vec3,
  e: Conditions,
  spin?: DTLSpin,
  elapsedSeconds = 0,
): Vec3 | null {
  if (
    !velocity.every(Number.isFinite) ||
    ![e.rho, e.elevation, e.wind, e.cross, e.firmness].every(Number.isFinite) ||
    e.rho < 0 ||
    (spin &&
      (!Number.isFinite(spin.rpm) ||
        spin.rpm < 0 ||
        !spin.axis.every(Number.isFinite) ||
        (spin.decaySeconds !== undefined &&
          !Number.isFinite(spin.decaySeconds) &&
          spin.decaySeconds !== Infinity)))
  )
    return null;
  const wind: Vec3 = [e.cross, e.wind, 0];
  const relative = velocity.map((value, index) => value - wind[index]) as Vec3;
  const speed = Math.hypot(...relative);
  if (!Number.isFinite(speed)) return null;
  const coefficients = spin
    ? spinCoefficients(
        Math.max(speed, Number.EPSILON),
        spin.rpm *
          (spin.decaySeconds === undefined || spin.decaySeconds === Infinity
            ? 1
            : Math.exp(-elapsedSeconds / spin.decaySeconds)),
      )
    : { cd: ball.cd, cl: 0, s: 0 };
  const drag = dragConstant(e, coefficients.cd) * speed;
  const relativeUnit =
    speed > 0 ? (relative.map((x) => x / speed) as Vec3) : ([0, 0, 0] as Vec3);
  const acceleration: Vec3 = [
    -drag * relativeUnit[0],
    -drag * relativeUnit[1],
    -ball.g - drag * relativeUnit[2],
  ];
  if (!spin || coefficients.cl === 0 || speed === 0) return acceleration;
  const axis = unit(spin.axis);
  if (!axis) return null;
  const lift = dragConstant(e, 1) * coefficients.cl * speed * speed;
  const magnus = cross(axis, relativeUnit);
  acceleration[0] += lift * magnus[0];
  acceleration[1] += lift * magnus[1];
  acceleration[2] += lift * magnus[2];
  return acceleration;
}
