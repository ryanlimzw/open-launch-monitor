import { ball } from "./constants";
import type { DTLCamera, DTLProjection, DTLState, Vec3 } from "../types";

const finite = (values: number[]) => values.every(Number.isFinite);

function validCamera(camera: DTLCamera) {
  return (
    finite([
      ...camera.center,
      camera.yaw,
      camera.pitch,
      camera.roll,
      camera.width,
      camera.height,
      camera.focalLength,
      camera.cx,
      camera.cy,
      camera.distortion?.k1 ?? 0,
      camera.distortion?.k2 ?? 0,
      camera.rollingShutterMs ?? 0,
      camera.ballDiameter ?? ball.radius * 2,
    ]) &&
    camera.width > 0 &&
    camera.height > 0 &&
    camera.focalLength > 0 &&
    (camera.rollingShutterMs ?? 0) >= 0 &&
    (camera.ballDiameter ?? ball.radius * 2) > 0
  );
}

export function worldToCamera(point: Vec3, camera: DTLCamera): Vec3 | null {
  if (!validCamera(camera) || !finite(point)) return null;
  const [yaw, pitch, roll] = [camera.yaw, camera.pitch, camera.roll];
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const baseRight: Vec3 = [cy, -sy, 0];
  const baseDown: Vec3 = [sy * sp, cy * sp, -cp];
  const forward: Vec3 = [sy * cp, cy * cp, sp];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const right: Vec3 = [
    baseRight[0] * cr + baseDown[0] * sr,
    baseRight[1] * cr + baseDown[1] * sr,
    baseRight[2] * cr + baseDown[2] * sr,
  ];
  const down: Vec3 = [
    -baseRight[0] * sr + baseDown[0] * cr,
    -baseRight[1] * sr + baseDown[1] * cr,
    -baseRight[2] * sr + baseDown[2] * cr,
  ];
  const delta = point.map((value, index) => value - camera.center[index]) as Vec3;
  return [
    right[0] * delta[0] + right[1] * delta[1] + right[2] * delta[2],
    down[0] * delta[0] + down[1] * delta[1] + down[2] * delta[2],
    forward[0] * delta[0] + forward[1] * delta[1] + forward[2] * delta[2],
  ];
}

export function projectCameraPoint(
  cameraPoint: Vec3,
  camera: DTLCamera,
): Omit<DTLProjection, "timestamp" | "camera"> | null {
  if (!validCamera(camera) || !finite(cameraPoint) || cameraPoint[2] <= 0) return null;
  const [x, y, depth] = cameraPoint;
  const xn = x / depth, yn = y / depth, radius2 = xn * xn + yn * yn;
  const distortion = camera.distortion;
  const radial =
    1 + (distortion?.k1 ?? 0) * radius2 + (distortion?.k2 ?? 0) * radius2 * radius2;
  if (!Number.isFinite(radial) || radial <= 0) return null;
  return {
    pixel: {
      x: camera.cx + camera.focalLength * xn * radial,
      y: camera.cy + camera.focalLength * yn * radial,
    },
    depth,
    diameter: (camera.focalLength * (camera.ballDiameter ?? ball.radius * 2) * radial) / depth,
  };
}

export function observationTimestamp(
  frameTimestamp: number,
  row: number,
  camera: DTLCamera,
) {
  if (!validCamera(camera) || !Number.isFinite(frameTimestamp) || !Number.isFinite(row)) return null;
  if (row < 0 || row > camera.height) return null;
  return frameTimestamp + ((camera.rollingShutterMs ?? 0) / 1000) * (row / camera.height);
}

export function projectState(
  state: DTLState,
  camera: DTLCamera,
  row = 0,
): DTLProjection | null {
  if (!Number.isFinite(state.t) || !finite([...state.position, ...state.velocity])) return null;
  const timestamp = observationTimestamp(state.t, row, camera);
  const cameraPoint = worldToCamera(state.position, camera);
  const projected = cameraPoint && projectCameraPoint(cameraPoint, camera);
  return timestamp === null || !projected
    ? null
    : { ...projected, camera: cameraPoint, timestamp };
}

export function horizonPixelY(camera: DTLCamera) {
  if (!validCamera(camera) || Math.abs(Math.cos(camera.pitch)) < Number.EPSILON) return null;
  return camera.cy + camera.focalLength * Math.tan(camera.pitch);
}
