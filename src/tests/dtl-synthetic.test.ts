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
});
