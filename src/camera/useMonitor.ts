import { useEffect, useRef, useState } from "react";
import { capture, microphone, open } from "./capture";
import {
  blank,
  initial,
  type Calibration,
  type Frame,
  type FrameReply,
  type Message,
} from "../types";
import { FrameCycle } from "./frameCycle";
import { synthetic } from "../vision/synthetic";
import { get, set } from "../storage/database";
export type Stage =
  | "welcome"
  | "camera"
  | "calibrate"
  | "ready"
  | "armed"
  | "tracking"
  | "result";
export function useMonitor() {
  const video = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [stage, go] = useState<Stage>("welcome"),
    [demo, setDemo] = useState(false),
    [scene, scenario] = useState("Launch");
  const [devices, list] = useState<MediaDeviceInfo[]>([]),
    [settings, info] = useState<MediaTrackSettings>({});
  const [size, resize] = useState([800, 450]),
    [s, status] = useState(blank),
    [c, cal] = useState(initial);
  const [error, warn] = useState(""),
    [dropped, drops] = useState(0),
    [audio, sound] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const mic = useRef<Awaited<ReturnType<typeof microphone>> | null>(null);
  const cycle = useRef(new FrameCycle());
  const worker = useRef<Worker | null>(null),
    busy = useRef(false),
    stream = useRef<MediaStream | null>(null);
  const cancel = useRef(() => {}),
    seq = useRef(0),
    frame = useRef(-30),
    current = useRef({ stage, c, scene, size, continuous, waiting });
  current.current = { stage, c, scene, size, continuous, waiting };
  function post(msg: Message) {
    if (msg.kind !== "frame") cycle.current.advance();
    worker.current?.postMessage(
      msg,
      msg.kind === "frame" ? [msg.frame.pixels.buffer as ArrayBuffer] : [],
    );
  }
  function stop() {
    seq.current++;
    setContinuous(false);
    setWaiting(false);
    cancel.current();
    worker.current?.terminate();
    worker.current = null;
    busy.current = false;
    stream.current?.getTracks().forEach((t) => {
      t.onended = t.onmute = null;
      t.stop();
    });
    stream.current = null;
    mic.current?.stop();
    mic.current = null;
    sound(false);
    status(blank);
    drops(0);
  }
  function home() {
    stop();
    if (canvas.current) canvas.current.width = 800;
    if (video.current) video.current.srcObject = null;
    warn("");
    go("welcome");
  }
  function fail(msg: string) {
    home();
    warn(msg);
  }
  useEffect(() => {
    const hide = () => {
      if (
        document.hidden &&
        ["camera", "calibrate", "ready", "armed", "tracking"].includes(
          current.current.stage,
        )
      )
        fail("Camera paused. Restart setup to check the alignment.");
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);
  async function toggle() {
    if (mic.current) {
      mic.current.stop();
      mic.current = null;
      sound(false);
      return;
    }
    const id = seq.current;
    try {
      const m = await microphone();
      if (id !== seq.current || mic.current) m.stop();
      else {
        mic.current = m;
        sound(true);
        warn("");
      }
    } catch {
      warn("Microphone unavailable. Visual detection remains active.");
    }
  }
  function reset(next: Stage, cfg = c) {
    setWaiting(false);
    if (next !== "ready") setContinuous(false);
    frame.current = -30;
    cal(cfg);
    status(blank);
    post({ kind: "setup", c: cfg });
    go(next);
  }
  async function start(test: boolean, id?: string, quick = false) {
    stop();
    const token = seq.current;
    warn("");
    setDemo(test);
    go(test ? "calibrate" : "camera");
    info({});
    list([]);
    let dims = [800, 450];
    try {
      const w = new Worker(
        new URL("../workers/vision.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = w;
      w.onerror = () =>
        fail("Frame processing failed. Reload in a current browser.");
      w.onmessage = ({ data: reply }: MessageEvent<FrameReply>) => {
        if (token !== seq.current) return;
        busy.current = false;
        const data = cycle.current.receive(reply);
        if (!data) return;
        const phase = current.current.stage;
        if (phase === "result") return;
        status(data);
        if (
          phase === "ready" &&
          current.current.c.quick &&
          current.current.c.x < 0 &&
          data.found
        ) {
          const { x, y, diameter } = data.found;
          reset("ready", {
            ...current.current.c,
            x,
            y,
            diameter,
            sign: x > dims[0] / 2 ? -1 : 1,
          });
          setWaiting(true);
          return;
        }
        // Enqueue arm before another waiting frame can enter the worker.
        if (
          phase === "ready" &&
          current.current.continuous &&
          current.current.waiting &&
          data.phase === "waiting" &&
          data.holdMs >= 2000 &&
          !document.hidden
        ) {
          arm();
          return;
        }
        if (phase === "armed" || phase === "tracking") {
          if (data.phase === "waiting") {
            // Readiness changed just before the worker received the arm request.
            // Keep calibration and let the existing pre-shot check settle.
            frame.current = -30;
            setWaiting(current.current.continuous);
            go("ready");
          } else if (data.phase === "moved") {
            if (current.current.c.quick) {
              reset("ready", {
                ...initial,
                quick: true,
                height: 0,
                distance: 0,
              });
              setWaiting(true);
              return;
            }
            reset("calibrate", current.current.c);
            warn("Movement detected. Check the camera and recalibrate.");
          } else {
            if (
              data.phase === "result" &&
              !test &&
              video.current &&
              canvas.current
            ) {
              const cv = canvas.current;
              cv.width = dims[0];
              cv.height = dims[1];
              cv.getContext("2d")!.drawImage(
                video.current,
                0,
                0,
                cv.width,
                cv.height,
              );
            }
            go(data.phase);
          }
        }
      };
      function send(f: Frame, n: number) {
        if (
          token !== seq.current ||
          busy.current ||
          current.current.stage === "result"
        )
          return false;
        if (f.w !== dims[0] || f.h !== dims[1]) {
          const changed = dims[0] !== 0;
          dims = [f.w, f.h];
          resize(dims);
          if (changed) {
            if (current.current.c.quick) {
              reset("ready", {
                ...initial,
                quick: true,
                height: 0,
                distance: 0,
              });
              setWaiting(true);
              return false;
            }
            reset("calibrate", initial);
            warn("Image dimensions changed. Calibrate again.");
          }
        }
        busy.current = true;
        drops(n);
        post({ kind: "frame", frame: f, revision: cycle.current.revision });
        return true;
      }
      if (test) {
        resize(dims);
        reset("calibrate", { ...initial, x: 150, y: 350, diameter: 15 });
        const cv = canvas.current!;
        cv.width = 800;
        cv.height = 450;
        const ctx = cv.getContext("2d")!;
        let t = 0;
        const timer = setInterval(() => {
          if (busy.current || current.current.stage === "result") return;
          const { stage, c, scene } = current.current;
          const f = synthetic(
            ["armed", "tracking"].includes(stage) ? frame.current++ : -30,
            (t += 1000 / 60),
            c.sign,
            scene,
          );
          ctx.putImageData(
            new ImageData(f.pixels as Uint8ClampedArray<ArrayBuffer>, 800, 450),
            0,
            0,
          );
          send(f, 0);
        }, 1000 / 60);
        cancel.current = () => clearInterval(timer);
        return;
      }
      const media = await open(id);
      if (token !== seq.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const track = media.getVideoTracks()[0],
        v = video.current!;
      track.onended = () =>
        fail("Camera disconnected. Reconnect and restart setup.");
      track.onmute = () => {
        if (current.current.stage !== "result")
          fail("Camera interrupted. Restart setup.");
      };
      v.srcObject = media;
      await v.play();
      const opts = track.getSettings(),
        cams = await navigator.mediaDevices.enumerateDevices();
      const stored = await get("camera").catch(() => undefined);
      if (token !== seq.current) return;
      info(opts);
      list(cams.filter((x) => x.kind === "videoinput"));
      dims = [0, 0];
      const cfg =
        stored &&
        stored.id === opts.deviceId &&
        stored.width === v.videoWidth &&
        stored.height === v.videoHeight
          ? stored.c
          : initial;
      if (quick) {
        reset("ready", { ...initial, quick: true, height: 0, distance: 0 });
        setContinuous(true);
        setWaiting(true);
      } else reset("camera", cfg);
      cancel.current = capture(
        v,
        send,
        () => mic.current?.age() ?? Infinity,
        () => !busy.current && current.current.stage !== "result",
      );
    } catch (e) {
      if (token === seq.current)
        fail(
          e instanceof DOMException
            ? ((
                {
                  NotAllowedError:
                    "Allow camera access in browser settings and retry.",
                  NotFoundError:
                    "No camera found. Connect a camera or try the demo.",
                  NotReadableError:
                    "Camera busy. Close other camera apps and retry.",
                } as Record<string, string>
              )[e.name] ?? e.message)
            : String(e),
        );
    }
  }
  useEffect(() => {
    if (demo || stage === "welcome") return;
    const timer = setInterval(() => {
      const track = stream.current?.getVideoTracks()[0];
      if (track) info(track.getSettings());
    }, 1500);
    return () => clearInterval(timer);
  }, [stage, demo]);
  function ready() {
    const cfg = { ...c, diameter: s.diameter || c.diameter };
    if (!demo)
      void set("camera", {
        id: settings.deviceId,
        width: video.current!.videoWidth,
        height: video.current!.videoHeight,
        c: cfg,
      }).catch(() => warn("Calibration could not be saved."));
    warn("");
    reset("ready", cfg);
  }
  function nextBall(cfg = c) {
    reset("ready", cfg);
    setWaiting(true);
  }
  function arm() {
    setWaiting(false);
    frame.current = -20;
    post({ kind: "arm", c: current.current.c });
    go("armed");
  }
  return {
    continuous,
    setContinuous,
    waiting,
    nextBall,
    seq,
    video,
    canvas,
    stage,
    go,
    demo,
    scene,
    scenario,
    devices,
    settings,
    size,
    s,
    c,
    cal,
    error,
    warn,
    dropped,
    audio,
    toggle,
    home,
    start,
    reset,
    ready,
    arm,
    stream,
  };
}
