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
    expect(cameraSetupCopy("side-on").title).toContain("Side-On");
    expect(cameraSetupCopy("dtl").title).toContain("Portrait DTL");
    expect(cameraSetupCopy("dtl").position).toContain("upright");
  });
});
