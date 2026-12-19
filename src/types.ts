export type Point = { x: number; y: number };
import type { CameraMode } from "./camera/mode";
export type NormalizedBox = {x:number;y:number;w:number;h:number};
export type Calibration = Point & {
  searchBox?: NormalizedBox | null;
  height: number;
  distance: number;
  hand: string;
  quick?: boolean;
  view?: "level" | "elevated";
  groundDistance?: number;
  mountConfirmed?: boolean;
  elevatedOrigin?: Point & { diameter:number };
  manualAddress?: boolean;
  addressConfirmed?: boolean;
  search?: Point; // User-selected search centre; never a confirmed detection.
  sign: number;
  roll: number;
  target: number;
  diameter: number;
  marker: number;
  ends: Point[];
  roi: number;
  lost: number;
  dtl?: DtlCalibration;
};
export type DtlPose = { pitchDeg:number; rollDeg:number; headingDeg:number|null };
export type DtlImuStatus = "live"|"assumed"|"denied"|"unsupported"|"pending";
export type DtlPoseStatus = "live"|"assumed"|"manual";
export type DtlBadge = "trusted"|"check"|"warning";
export type DtlCalibration = {
  profile:"portrait-9x16-1x"; lensHeightCm:number; distanceM:number; scalePxPerM:number;
  ballDiameterPx:number; origin:Point; frame:{width:number;height:number}; targetHeadingDeg:number|null;
  yawRad:number; pitchRad:number; rollRad:number; imuStatus:DtlPoseStatus;
  refs:{origin:Point;targetEnd:Point}; badge:DtlBadge; badgeReason:string; warnings:string[];
};
export const initial: Calibration = {
  x: -1,
  y: -1,
  height: 100,
  distance: 300,
  hand: "Right",
  sign: 1,
  roll: 0,
  target: 0,
  diameter: 0,
  marker: 30,
  ends: [],
  roi: 100,
  lost: 3,
};
export type Candidate = Point & {
  t: number;
  size: number;
  score: number;
  blur: number;
  manual?: boolean;
};
export type Frame = {
  camera: string;
  t: number;
  w: number;
  h: number;
  pixels: Uint8ClampedArray;
  audio: number;
  presentedFrames?: number;
  droppedFrames?: number;
  rollingShutterMs?: number;
};
export type Status = {
  ballMoving?: boolean;
  readyToArm?: boolean;
  detectorMode?: "search"|"track"|"lost";
  detectorMs?: number;
  fullSearches?: number;
  localUpdates?: number;
  addressTrack?: (Point & { t:number; diameter:number })[];
  addressBall?: Point & { t:number; diameter:number };
  placementChange?: { from: Point; to: Point; t:number };
  liveFrames?: number;
  detectionScans?: number;
  lastFrameTime?: number;
  guidance?: string;
  clubSpeed?: number | null;
  found?: Point & { diameter: number };
  holdMs: number;
  present: boolean;
  stable: boolean;
  light: number;
  fps: number;
  track: Candidate[];
  phase: "moved" | "waiting" | "armed" | "tracking" | "result";
  audio: number | null;
  impact: number | null;
  shake: number;
  diameter: number;
  diagnostics?: {
  candidateFound: boolean;
  stable: boolean;
  consecutiveDetections: number;
  candidateScore: number;
  };
};
export const blank: Status = {
  holdMs: 0,
  present: false,
  stable: false,
  light: 0,
  fps: 0,
  track: [],
  phase: "waiting",
  audio: null,
  impact: null,
  shake: 0,
  diameter: 0,
};
export type Conditions = {
  rho: number;
  elevation: number;
  wind: number;
  cross: number;
  firmness: number;
};
export const ambient: Conditions = {
  rho: 1.225,
  elevation: 0,
  wind: 0,
  cross: 0,
  firmness: 0.4,
};
export type Vec3 = [number, number, number];
export type DTLSpin = {
  rpm: number;
  axis: Vec3;
  decaySeconds?: number;
};
export type DTLCamera = {
  center: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  width: number;
  height: number;
  focalLength: number;
  cx: number;
  cy: number;
  distortion?: { k1: number; k2?: number };
  rollingShutterMs?: number;
  ballDiameter?: number;
};
export type DTLState = {
  t: number;
  position: Vec3;
  velocity: Vec3;
};
export type DTLProjection = {
  camera: Vec3;
  pixel: Point;
  depth: number;
  diameter: number;
  timestamp: number;
};
export type DTLParameters = {
  speed: number;
  verticalLaunchAngle: number;
  horizontalLaunchAngle: number;
  spinRpm: number;
  spinAxisTilt: number;
};
export type DTLObservation = {
  timestamp: number;
  pixel: Point;
  confidence?: number;
  row?: number;
};
export type DTLCurveConfidence = {
  score: number;
  lateralEvidence: number;
};
export type DTLCovarianceBand = {
  low: number;
  high: number;
  halfWidth: number;
  sigma: number;
};
export type DTLSolverDiagnostics = {
  rmse: number;
  cost: number;
  iterations: number;
  starts: number;
  trackedDuration: number;
  estimatedTrackedDistance: number;
  carryBand: DTLCovarianceBand;
  curveConfidence: DTLCurveConfidence;
  converged: boolean;
  preApex: boolean;
};
export type Launch = {
  speed: number;
  angle: number;
  direction: number | null;
  projected: boolean;
};
export type Flight = {
  carry: number;
  apex: number;
  time: number;
  offline: number | null;
  path: number[][];
  roll: number;
};
export type Shot = {
  id: string;
  session: string;
  date: string;
  camera: string;
  cameraMode?: CameraMode;
  w: number;
  h: number;
  player?: string;
  club: string;
  c: Calibration;
  env: Conditions;
  status: Status;
  original: Candidate[];
  launch: Launch | null;
  flight: Flight | null;
  confidence: number;
  warnings: string[];
  spin: null;
  adjust: number;
  edited: boolean;
};
export type Message =
  | { kind: "frame"; frame: Frame; revision: number }
  | { kind: "setup" | "arm" | "address"; c: Calibration; revision?:number };

export type FrameReply = { kind?:"frame"|"arm"; accepted?:boolean; revision: number; status: Status };
