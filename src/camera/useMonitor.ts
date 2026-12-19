import type { MountSettings } from "../settings/usePreferences";
import { DEFAULT_PREFERENCES, type MonitorPreferences } from "../settings/preferences";
import { ELEVATED_DEFAULTS, canCaptureBall } from "../calibration/mount";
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
import { processRecordedFrames } from "./recordedFrames";
import { synthetic } from "../vision/synthetic";
import { get, set } from "../storage/database";
import { buildDtlCalibration } from "../calibration/dtl";
import type { DtlPose, DtlPoseStatus } from "../types";

/** Route recorded input through the same consumer used by live capture. */
export function processRecordedInput(
  frames: Iterable<Frame>,
  consume: (frame: Frame, droppedFrames: number) => boolean,
): number {
  return processRecordedFrames(frames, (frame) => {
    consume(frame, 0);
  });
}

export type Stage =
  | "welcome"
  | "camera"
  | "calibrate"
  | "ready"
  | "armed"
  | "tracking"
  | "result";
export function useMonitor(preferences:MonitorPreferences=DEFAULT_PREFERENCES,mount?:MountSettings) {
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
  const [error, warn] = useState(""), [warnings,setWarnings]=useState<string[]>([]),
    [dropped, drops] = useState(0),
    [audio, sound] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [paused,setPaused] = useState(false);
  const [armPending,setArmPending]=useState(false);
  const [stalled,setStalled]=useState(false);
  const restartFrames=useRef<(()=>void)|null>(null);
  const lastAdvance=useRef(performance.now()),lastMediaTime=useRef(-Infinity),recoveryAttempted=useRef(false);
  const mic = useRef<Awaited<ReturnType<typeof microphone>> | null>(null);
  const cycle = useRef(new FrameCycle());
  const worker = useRef<Worker | null>(null),
    busy = useRef(false),
    stream = useRef<MediaStream | null>(null);
  const cancel = useRef(() => {}),
    seq = useRef(0),
    frame = useRef(-30),
    recorded = useRef<(frames: Iterable<Frame>) => number>(() => 0),
    current = useRef({ stage, c, scene, size, continuous, waiting, paused, preferences, mount, armPending });
  current.current = { stage, c, scene, size, continuous, waiting, paused, preferences, mount, armPending };
  const dtlPose=useRef<DtlPose&{imuStatus:DtlPoseStatus}>({pitchDeg:0,rollDeg:0,headingDeg:null,imuStatus:"assumed"});
  function post(msg: Message) {
    if (msg.kind !== "frame") cycle.current.advance();
    worker.current?.postMessage(
      msg.kind === "frame" ? msg : {...msg,revision:cycle.current.revision},
      msg.kind === "frame" ? [msg.frame.pixels.buffer as ArrayBuffer] : [],
    );
  }
  function stop() {
    seq.current++;
    restartFrames.current=null;
    current.current.armPending=false;setArmPending(false);
    setStalled(false);
    setContinuous(false);
    setWaiting(false);
    setPaused(false);
    cancel.current();
    worker.current?.terminate();
    worker.current = null;
    busy.current = false;
    recorded.current = () => 0;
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
    current.current.c=cfg;current.current.stage=next;current.current.waiting=false;
    current.current.armPending=false;setArmPending(false);
    if(next!=="ready")current.current.continuous=false;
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
    lastAdvance.current=performance.now();lastMediaTime.current=-Infinity;recoveryAttempted.current=false;
    let dims = [800, 450];
    try {
      function installWorker() {
        worker.current?.terminate();busy.current=false;
        const w = new Worker(
          new URL("../workers/vision.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.current = w;
        w.onerror = () => {if(worker.current===w&&token===seq.current)fail("Frame processing failed. Restart the monitor.");};
        w.onmessage = ({ data: reply }: MessageEvent<FrameReply>) => {
          if (token !== seq.current || worker.current!==w) return;
          if(reply.kind!=="arm")busy.current = false;
          const data = cycle.current.receive(reply);
          if (!data || current.current.paused) return;
          if(reply.kind==="arm") {
            current.current.armPending=false;setArmPending(false);
            status(previous=>({...previous,...data}));
            if(reply.accepted) {current.current.stage="armed";go("armed");}
            else {current.current.stage="ready";go("ready");setWaiting(current.current.continuous);}
            return;
          }
          let phase = current.current.stage;
          if (phase === "result") return;
          if(current.current.armPending&&data.phase==="armed") {
            current.current.armPending=false;setArmPending(false);
            current.current.stage="armed";go("armed");phase="armed";
          }
          if(data.lastFrameTime!==undefined&&data.lastFrameTime>lastMediaTime.current) {
            lastMediaTime.current=data.lastFrameTime;lastAdvance.current=performance.now();
            recoveryAttempted.current=false;setStalled(false);
          }
          status(data);
          if (
            (phase === "calibrate" || phase === "ready" || (phase === "armed" && data.phase === "waiting")) &&
            current.current.c.quick &&
            data.found
          ) {
            const { x, y, diameter } = data.found;
            const cfg={
              ...current.current.c,x,y,diameter,search:undefined,
              elevatedOrigin:current.current.c.view==="elevated"&&current.current.c.mountConfirmed
                ?current.current.c.elevatedOrigin??{x,y,diameter}:undefined,
              sign:current.current.c.x<0?(x>dims[0]/2?-1:1):current.current.c.sign,
            };
            if(current.current.preferences.cameraMode==="dtl") {
              const dtl=buildDtlCalibration({origin:{x,y},ballDiameterPx:diameter,frame:{width:dims[0],height:dims[1]},lensHeightCm:current.current.preferences.dtlLensHeightCm,pose:dtlPose.current});
              if(dtl) (cfg as typeof cfg & {dtl?:typeof dtl}).dtl=dtl;
            }
            current.current.c=cfg;cal(cfg);
            post({kind:"address",c:cfg});
            current.current.stage="ready";go("ready");
            setWaiting(current.current.continuous);
            // A repositioned armed ball needs one fresh address baseline first.
            if(phase==="armed")return;
          }
          // Enqueue arm before another waiting frame can enter the worker.
          if (
            phase === "ready" &&
            !current.current.armPending &&
            data.phase === "waiting" &&
            data.present &&
            data.readyToArm &&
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
                  ...current.current.c,
                  x: -1, y: -1, diameter: 0, elevatedOrigin:undefined, quick: true,
                });
                setWaiting(current.current.continuous);
                return;
              }
              reset("calibrate", current.current.c);
              warn("Movement detected. Check the camera and recalibrate.");
            } else {
              if (
                data.phase === "result" &&
                !test &&
                !current.current.continuous &&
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
      }
      installWorker();
      function send(f: Frame, n: number) {
        if (
          token !== seq.current ||
          busy.current ||
          (current.current.stage === "result" || current.current.paused)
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
                ...current.current.c,
                x: -1, y: -1, diameter: 0, elevatedOrigin:undefined, quick: true,
              });
              setWaiting(current.current.continuous);
              return false;
            }
            reset("calibrate", initial);
            warn("Image dimensions changed. Calibrate again.");
          }
        }
        busy.current = true;
        drops(n);
        post({ kind: "frame", frame: {...f, rollingShutterMs: current.current.preferences.rollingShutterMs}, revision: cycle.current.revision });
        return true;
      }
      recorded.current = (frames) => processRecordedInput(frames, send);
      if (test) {
        resize(dims);
        reset("calibrate", { ...initial, x: 150, y: 350, diameter: 15 });
        const cv = canvas.current!;
        cv.width = 800;
        cv.height = 450;
        const ctx = cv.getContext("2d")!;
        let t = 0;
        const timer = setInterval(() => {
          if (busy.current || current.current.stage === "result" || current.current.paused) return;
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
        restartFrames.current=()=>{
          installWorker();reset(current.current.stage==="calibrate"?"calibrate":"ready",current.current.c);
          status(blank);drops(0);
        };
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
        const storedMount=current.current.mount??await get("mount").catch(()=>undefined);
        if(token!==seq.current)return;
        reset("ready", { ...initial, quick: true, distance: 0, ...ELEVATED_DEFAULTS,
          ...(storedMount&&["level","elevated"].includes(storedMount.view)?storedMount:{}), searchBox:current.current.preferences.searchBox, elevatedOrigin:undefined });
        setContinuous(current.current.preferences.handsFree);
        setWaiting(current.current.preferences.handsFree);
      } else reset("camera", cfg);
      const beginCapture=()=>capture(
        v,send,()=>mic.current?.age()??Infinity,
        ()=>!busy.current&&current.current.stage!=="result"&&!current.current.paused,
      );
      cancel.current=beginCapture();
      restartFrames.current=()=> {
        cancel.current();installWorker();
        const cfg=current.current.c.quick
          ? {...current.current.c,x:-1,y:-1,diameter:0,elevatedOrigin:undefined}
          : current.current.c;
        const next=["camera","calibrate"].includes(current.current.stage)?current.current.stage as Stage:"ready";
        reset(next,cfg);drops(0);
        void v.play().catch(()=>fail("Camera playback could not resume. Restart camera setup."));
        cancel.current=beginCapture();
      };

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
    setWaiting(current.current.continuous);
  }
  function arm() {
    if(current.current.paused || current.current.stage!=="ready" || !canCaptureBall(current.current.c))return;
    setWaiting(false);
    frame.current = -20;
    if(current.current.armPending)return;
    current.current.armPending=true;current.current.waiting=false;setArmPending(true);
    post({ kind: "arm", c: current.current.c });
  }
  function setDtlPose(pose:DtlPose&{imuStatus:DtlPoseStatus}) { dtlPose.current=pose; }
  function warnAll(list:string[]) { setWarnings(list);warn(list[0]??""); }
  function pause() {
    current.current.paused=true;setPaused(true);
    if(current.current.stage==="armed")reset("ready",current.current.c);
  }
  function refresh() {
    lastAdvance.current=performance.now();lastMediaTime.current=-Infinity;
    recoveryAttempted.current=false;setStalled(false);
    restartFrames.current?.();
    if(current.current.stage==="ready")setWaiting(current.current.continuous);
  }
  function processRecorded(frames: Iterable<Frame>) {
    return recorded.current(frames);
  }
  function resume() {
    if(!current.current.paused)return;
    current.current.paused=false;setPaused(false);
    refresh();
  }
  useEffect(()=> {
    const timer=setInterval(()=> {
      if(current.current.paused||["welcome","result"].includes(current.current.stage)||(!stream.current&&!demo))return;
      if(performance.now()-lastAdvance.current<2000)return;
      setStalled(true);
      if(!recoveryAttempted.current&&restartFrames.current) {
        recoveryAttempted.current=true;restartFrames.current();
        if(current.current.stage==="ready")setWaiting(current.current.continuous);
      }
    },500);
    return ()=>clearInterval(timer);
  },[demo]);
  return {
    paused,pause,resume,refresh,stalled,armPending,
    continuous,
    setContinuous,
    waiting: waiting && continuous,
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
    warnings,warnAll,setDtlPose,
    dropped,
    audio,
    toggle,
    home,
    start,
    reset,
    ready,
    arm,
    stream,
    processRecorded,
  };
}
