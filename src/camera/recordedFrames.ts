import type { Frame } from "../types";

/** Process a caller-provided recording through the same frame consumer as live capture. */
export function processRecordedFrames(
  frames: Iterable<Frame>,
  consume: (frame: Frame) => void,
): number {
  let count = 0;
  for (const frame of frames) {
    consume(frame);
    count++;
  }
  return count;
}
