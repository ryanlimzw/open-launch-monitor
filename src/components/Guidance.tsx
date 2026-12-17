import { useEffect, useRef, useState } from "react";
import { radius } from "../vision/address";
import type { Monitor } from "./Controls";
let sound: AudioContext | undefined;
export function unlockSound() {
  try {
    sound ??= new AudioContext();
    void sound.resume().catch(() => {});
  } catch {
    /* Visual guidance is always available. */
  }
}
export function Guidance({ m, scanning }: { m: Monitor; scanning: boolean }) {
  const {
    stage,
    s,
    c,
    size: [w, h],
  } = m;
  const [audio, enable] = useState(true),
    [flash, toggle] = useState(false),
    [error, fail] = useState(false);
  const track = m.stream.current?.getVideoTracks()[0];
  const capable = (
    track?.getCapabilities?.() as
      (MediaTrackCapabilities & { torch?: boolean }) | undefined
  )?.torch;
  const armed = stage === "armed",
    ready = stage === "ready",
    aligned = ready && s.present && s.stable;
  const pulse =
    ready &&
    !aligned &&
    !!s.guidance &&
    s.guidance !== "Place one ball against a contrasting background";
  const mode =
    !flash || scanning
      ? "off"
      : armed || stage === "tracking" || aligned
        ? "on"
        : pulse
          ? "pulse"
          : "off";
  const active = useRef(false);
  useEffect(() => {
    if (!track || !capable || (!active.current && mode === "off")) return;
    let disposed = false;
    const set = (on: boolean) => {
      active.current = on;
      track
        .applyConstraints({
          ...track.getConstraints(),
          advanced: [
            ...(track.getConstraints().advanced ?? []).filter(
              (rule) => !("torch" in rule),
            ),
            { torch: on } as MediaTrackConstraintSet,
          ],
        })
        .catch(() => {
          if (!disposed) {
            fail(true);
            toggle(false);
          }
        });
    };
    set(mode !== "off");
    const id =
      mode === "pulse"
        ? setInterval(() => set(!active.current), 850)
        : undefined;
    return () => {
      disposed = true;
      clearInterval(id);
    };
  }, [track, capable, mode]);
  useEffect(() => {
    if (!armed || !audio || sound?.state !== "running") return;
    const osc = sound.createOscillator(),
      gain = sound.createGain(),
      now = sound.currentTime;
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(sound.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }, [armed]);
  if (!ready && !armed && stage !== "tracking") return null;
  if (c.quick && c.x < 0)
    return (
      <div className="aim">
        <div style={{ left: "50%", top: "66%", width: "90%", height: "57%" }} />
      </div>
    );
  const r = radius(c);
  return (
    <>
      <div className={"aim " + (armed ? "locked" : "")} aria-hidden="true">
        {scanning ? (
          <div className="scanbox" />
        ) : (
          <div
            style={{
              left: (c.x / w) * 100 + "%",
              top: (c.y / h) * 100 + "%",
              width: (r * 200) / w + "%",
              height: (r * 200) / h + "%",
            }}
          />
        )}
      </div>
      <div className="signals">
        <strong role="status">
          {scanning
            ? "Scan club"
            : armed
              ? "● Armed · Ready to hit"
              : stage === "tracking"
                ? "Tracking"
                : s.guidance ||
                  (!s.stable
                    ? "Hold steady"
                    : m.waiting
                      ? "Ball aligned"
                      : "Ball aligned · Tap Arm")}
        </strong>
        {ready && !scanning && (
          <div className="row">
            <label>
              <input
                type="checkbox"
                checked={audio}
                onChange={() => {
                  unlockSound();
                  enable(!audio);
                }}
              />{" "}
              Ready ping
            </label>
            {capable && !error ? (
              <label>
                <input
                  type="checkbox"
                  checked={flash}
                  onChange={() => toggle(!flash)}
                />{" "}
                Flash guidance
              </label>
            ) : (
              !m.demo && <small>Torch unavailable</small>
            )}
          </div>
        )}
      </div>
    </>
  );
}
