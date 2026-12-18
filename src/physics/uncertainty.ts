import type { DTLCovarianceBand } from "../types";

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

function invert(matrix: number[][]) {
  const size = matrix.length;
  const augmented = matrix.map((row, rowIndex) => [
    ...row,
    ...Array.from({ length: size }, (_, column) => (column === rowIndex ? 1 : 0)),
  ]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (!Number.isFinite(augmented[pivot][column]) || Math.abs(augmented[pivot][column]) < 1e-10) {
      return null;
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column];
    for (let value = 0; value < size * 2; value += 1) augmented[column][value] /= divisor;
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      for (let value = 0; value < size * 2; value += 1) {
        augmented[row][value] -= factor * augmented[column][value];
      }
    }
  }
  return augmented.map((row) => row.slice(size));
}

export function covarianceFromJacobian(
  jacobian: number[][],
  residualVariance: number,
): number[][] | null {
  if (jacobian.length === 0 || jacobian[0]?.length === 0) return null;
  const size = jacobian[0].length;
  const normal = Array.from({ length: size }, () => Array(size).fill(0));
  for (const row of jacobian) {
    if (row.length !== size || row.some((value) => !Number.isFinite(value))) return null;
    for (let column = 0; column < size; column += 1) {
      for (let other = 0; other < size; other += 1) {
        normal[column][other] += row[column] * row[other];
      }
    }
  }
  const inverse = invert(normal);
  if (!inverse) return null;
  const scale = Number.isFinite(residualVariance) && residualVariance > 0 ? residualVariance : 1;
  return inverse.map((row) => row.map((value) => value * scale));
}

export type CarryBandInput = {
  carry: number | null;
  covariance: number[][] | null;
  carryGradient: number[] | null;
  rmse: number;
  trackedDuration: number;
  preApex: boolean;
};

export function carryBandFromCovariance(input: CarryBandInput): DTLCovarianceBand {
  const carry = input.carry;
  if (carry === null || !Number.isFinite(carry)) return { low: 0, high: 0, halfWidth: 0, sigma: 0 };
  let variance = 0;
  if (input.covariance && input.carryGradient && input.covariance.length === input.carryGradient.length) {
    for (let row = 0; row < input.carryGradient.length; row += 1) {
      for (let column = 0; column < input.carryGradient.length; column += 1) {
        variance +=
          input.carryGradient[row] * input.covariance[row][column] * input.carryGradient[column];
      }
    }
  }
  const covarianceSigma = Number.isFinite(variance) && variance > 0 ? Math.sqrt(variance) : Math.abs(carry) * 0.06;
  const durationFactor = clamp(2.5 / Math.max(input.trackedDuration, 0.25), 1, 5);
  const evidenceFactor = input.preApex ? 1.65 : 1;
  const fitFactor = clamp(1 + Math.max(0, input.rmse - 1) / 8, 1, 2.5);
  const sigma = Math.max(2, covarianceSigma * durationFactor * evidenceFactor * fitFactor);
  const halfWidth = Math.max(1.96 * sigma, 4 * durationFactor * evidenceFactor);
  return {
    low: Math.max(0, carry - halfWidth),
    high: carry + halfWidth,
    halfWidth,
    sigma,
  };
}

export const calculateCarryBand = carryBandFromCovariance;
