import { it, expect, vi } from "vitest";
import { prefer60 } from "../camera/capture";
function lens(max: number, rate: number) {
  const applyConstraints = vi.fn(async (c: MediaTrackConstraints) => {
    if ((c.width as ConstrainULongRange)?.ideal !== 960)
      throw Error("unsupported");
    rate = 60;
  });
  const track = {
    getCapabilities: () => ({ frameRate: { max } }),
    getSettings: () => ({ frameRate: rate }),
    applyConstraints,
  } as unknown as MediaStreamTrack;
  return { track, applyConstraints };
}
it("tries lower resolution on the same lens to reach 60", async () => {
  const { track, applyConstraints } = lens(60, 30);
  await prefer60(track);
  expect(applyConstraints).toHaveBeenCalledTimes(2);
  expect(applyConstraints.mock.calls[0][0]).toMatchObject({
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 60, min: 59 },
  });
  expect(track.getSettings().frameRate).toBe(60);
});
it("keeps 30-only and already running 59.94 fps tracks", async () => {
  for (const rate of [30, 59.94]) {
    const { track, applyConstraints } = lens(rate, rate);
    await prefer60(track);
    expect(applyConstraints).not.toHaveBeenCalled();
  }
});
it("keeps the working stream when all retries fail", async () => {
  const { track, applyConstraints } = lens(60, 30);
  applyConstraints.mockRejectedValue(Error("unsupported"));
  await prefer60(track);
  expect(track.getSettings().frameRate).toBe(30);
});
