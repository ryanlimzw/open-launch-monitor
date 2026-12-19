import { describe, expect, it } from "vitest";
import { DEFAULT_CAMERA_MODE, cameraSetupCopy, normalizeCameraMode } from "../camera/mode";
import { DEFAULT_PREFERENCES, readPreferences } from "../settings/preferences";

describe("camera modes", () => {
  it("defaults fresh and legacy preferences to Side-On", () => {
    expect(DEFAULT_PREFERENCES.cameraMode).toBe(DEFAULT_CAMERA_MODE);
    expect(readPreferences(null).cameraMode).toBe("side-on");
    expect(readPreferences({ cameraMode: "invalid" }).cameraMode).toBe("side-on");
  });
  it("accepts and preserves Portrait DTL", () => {
    expect(readPreferences({ cameraMode: "dtl" }).cameraMode).toBe("dtl");
    expect(normalizeCameraMode("dtl")).toBe("dtl");
  });
  it("branches setup guidance by mode", () => {
    const side = cameraSetupCopy("side-on");
    const dtl = cameraSetupCopy("dtl");
    expect(side.title).toBe("Set up your Side-On monitor");
    expect(side.position).toBe("Mount your phone facing the golfer across the target line, outside the swing and ball path. Use landscape and bright light.");
    expect(side.frame).toBe("Keep one whole ball visible with clear contrast and leave space downrange. Quick Start searches the full camera frame automatically.");
    expect(dtl.title).toContain("Portrait DTL");
    expect(dtl.position).toContain("upright");
    expect(Object.values(dtl).join(" ")).toMatch(/9:16|1x|2.5-3.5 m|mat|alignment stick|42.67|1.33|tee/);
    expect(side.title + side.position).not.toContain("2.5-3.5 m");
  });
});
