import { describe, expect, it } from "vitest";
import { parameterBoundsContain, solveDTL } from "../physics/dtlSolver";
import {
  generateSyntheticFlight,
  SYNTHETIC_FLIGHT_NAMES,
  type SyntheticFlightName,
} from "../physics/synthetic";

describe("deterministic DTL synthetic flight matrix", () => {
  it.each(SYNTHETIC_FLIGHT_NAMES)("solves the named %s flight through the production path", (name) => {
    const fixture = generateSyntheticFlight(name, { cutoffSeconds: 1.5, noisePx: 0.25 });
    const result = solveDTL({
      observations: fixture.observations,
      camera: fixture.camera,
      conditions: fixture.conditions,
      clubGroup: fixture.clubGroup,
    });

    expect(result).not.toBeNull();
    expect(result?.converged).toBe(true);
    expect(parameterBoundsContain(result!.parameters)).toBe(true);
    expect(result?.predictions).toHaveLength(fixture.observations.length);
    expect(result?.rmse).toBeLessThan(2);
    expect(result?.trackedDuration).toBeCloseTo(1.5, 8);
  });

  it("keeps fixture generation deterministic for the same named shot and seed", () => {
    const first = generateSyntheticFlight("driverDraw", { noisePx: 1.25, cutoffSeconds: 1.5 });
    const second = generateSyntheticFlight("driverDraw", { noisePx: 1.25, cutoffSeconds: 1.5 });

    expect(second).toEqual(first);
  });

  it("uses the documented club priors as the representative fixture baseline", () => {
    const names: SyntheticFlightName[] = ["chip", "ironFade", "driverDraw", "wedge"];
    const groups = names.map((name) => generateSyntheticFlight(name).clubGroup);

    expect(groups).toEqual(["chip", "iron", "driver", "wedge"]);
  });

  it("keeps noisy fits bounded across the complete flight matrix", () => {
    for (const name of SYNTHETIC_FLIGHT_NAMES) {
      const fixture = generateSyntheticFlight(name, { cutoffSeconds: 2.5, noisePx: 1.5 });
      const result = solveDTL({
        observations: fixture.observations,
        camera: fixture.camera,
        conditions: fixture.conditions,
        clubGroup: fixture.clubGroup,
        imageSigmaPx: 1.5,
      });

      expect(result, name).not.toBeNull();
      expect(parameterBoundsContain(result!.parameters)).toBe(true);
      expect(result!.converged).toBe(true);
      expect(result!.rmse).toBeLessThan(6);
    }
  });

  it("consumes supplied variable frame intervals and preserves dropped-frame duration", () => {
    const timestamps = [0, 0.013, 0.041, 0.095, 0.18, 0.31, 0.47, 0.68, 0.93, 1.15, 1.37, 1.5];
    const variable = generateSyntheticFlight("ironFade", { timestamps, cutoffSeconds: 1.5 });
    const dropped = generateSyntheticFlight("ironFade", {
      timestamps,
      cutoffSeconds: 1.5,
      droppedIndices: [3, 4, 5, 8],
      noisePx: 0.5,
    });
    const result = solveDTL({
      observations: dropped.observations,
      camera: dropped.camera,
      conditions: dropped.conditions,
      clubGroup: dropped.clubGroup,
    });

    expect(variable.observations.map((observation) => observation.timestamp)).toEqual(timestamps);
    expect(result).not.toBeNull();
    expect(result!.trackedDuration).toBeCloseTo(1.5, 8);
    expect(result!.estimatedTrackedDistance).toBeGreaterThan(10);
    expect(result!.converged).toBe(true);
  });

  it("widens carry bands for shorter and pre-apex cutoffs", () => {
    const cutoffs = [0.5, 1.5, 2.5, 3.5] as const;
    const results = cutoffs.map((cutoffSeconds) => {
      const fixture = generateSyntheticFlight("driverDraw", { cutoffSeconds: cutoffSeconds, noisePx: 0.25 });
      return solveDTL({
        observations: fixture.observations,
        camera: fixture.camera,
        conditions: fixture.conditions,
        clubGroup: fixture.clubGroup,
      });
    });

    expect(results.every(Boolean)).toBe(true);
    const widths = results.map((result) => result!.carryBand.halfWidth);
    expect(widths[0]).toBeGreaterThan(widths[1]);
    expect(widths[1]).toBeGreaterThan(widths[2]);
    expect(widths[2]).toBeGreaterThan(widths[3]);
    expect(results[0]!.preApex).toBe(true);
    expect(results[3]!.preApex).toBe(false);
  });

  it("rejects insufficient evidence instead of returning an unconstrained fit", () => {
    const fixture = generateSyntheticFlight("wedge", { cutoffSeconds: 0.5 });
    const result = solveDTL({
      observations: fixture.observations.slice(0, 2),
      camera: fixture.camera,
      conditions: fixture.conditions,
      clubGroup: fixture.clubGroup,
    });

    expect(result).toBeNull();
  });
});
