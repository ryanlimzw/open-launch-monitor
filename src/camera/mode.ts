export type CameraMode = "side-on" | "dtl";
export const DEFAULT_CAMERA_MODE: CameraMode = "side-on";
export const CAMERA_MODE_LABELS: Record<CameraMode, string> = { "side-on": "Side-On", dtl: "Portrait DTL" };
export function normalizeCameraMode(value: unknown): CameraMode { return value === "dtl" ? "dtl" : DEFAULT_CAMERA_MODE; }
export function cameraSetupCopy(mode: CameraMode) {
  return mode === "dtl"
    ? { title: "Set up your Portrait DTL monitor", position: "Mount your phone upright in the range bay, looking down the target line. Keep the tripod outside the club and ball path with the full flight visible.", frame: "Keep the ball and the downrange flight area visible. Use bright light and leave room for the shot to travel through the frame." }
    : { title: "Set up your Side-On monitor", position: "Mount your phone facing the golfer across the target line, outside the swing and ball path. Use landscape and bright light.", frame: "Keep one whole ball visible with clear contrast and leave space downrange. Quick Start searches the full camera frame automatically." };
}
