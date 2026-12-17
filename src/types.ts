export type Point = { x: number; y: number };
export type Calibration = Point & {
  height: number;
  distance: number;
  hand: string;
  quick?: boolean;
  sign: number;
  roll: number;
  target: number;
  diameter: number;
  marker: number;
  ends: Point[];
  roi: number;
  lost: number;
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
};
export type Status = {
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
  | { kind: "setup" | "arm"; c: Calibration };

export type FrameReply = { revision: number; status: Status };
