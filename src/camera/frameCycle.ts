import type { FrameReply } from "../types";

// A frame already in the worker can finish after a setup or arm command.
// Release its capture slot but never use it to drive the new UI state.
export class FrameCycle {
  revision = 0;
  advance() {
    this.revision++;
  }
  receive(reply: FrameReply) {
    return reply.revision === this.revision ? reply.status : null;
  }
}
