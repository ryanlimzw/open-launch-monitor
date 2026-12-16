import { Detector } from "../vision/detector";
import type { Message } from "../types";
let detector: Detector;
self.onmessage = ({ data: m }: MessageEvent<Message>) => {
  if (m.kind === "frame")
    self.postMessage({
      revision: m.revision,
      status: detector.process(m.frame),
    });
  else if (m.kind === "setup") detector = new Detector(m.c);
  else detector.arm(m.c);
};
