import type { Frame } from "../types";
const preferred = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 60 },
};
export async function prefer60(track: MediaStreamTrack) {
  const caps = track.getCapabilities?.() as MediaTrackCapabilities & {
    focusMode?: string[];
  };
  const focus = caps?.focusMode?.includes("continuous")
    ? [{ focusMode: "continuous" } as MediaTrackConstraintSet]
    : [];
  const current = track.getSettings().frameRate ?? 0;
  // Negotiate on the chosen lens so a 60 fps front camera cannot displace the rear camera.
  if (current < 59 && (caps?.frameRate?.max ?? 60) >= 59) {
    for (const [width, height] of [
      [1280, 720],
      [960, 540],
      [640, 480],
    ]) {
      try {
        await track.applyConstraints({
          width: { ideal: width },
          height: { ideal: height },
          frameRate: { min: 59, ideal: 60 },
          advanced: focus,
        });
        if ((track.getSettings().frameRate ?? 60) >= 59) return;
      } catch {
        /* Unsupported combinations leave the active stream intact. */
      }
    }
  }
  if (focus.length)
    await track
      .applyConstraints({ ...track.getConstraints(), advanced: focus })
      .catch(() => {});
}
export async function open(id?: string) {
  if (!isSecureContext)
    throw Error("Use HTTPS or localhost to access the camera.");
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error("Camera access unsupported. Try current Safari or Chrome.");
  const device = id
    ? { deviceId: { exact: id } }
    : { facingMode: { ideal: "environment" } };
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      ...device,
      ...preferred,
    },
  });
  await prefer60(stream.getVideoTracks()[0]);
  return stream;
}
export async function microphone() {
  const ctx = new AudioContext();
  try {
    await ctx.resume();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: false,
        noiseSuppression: false,
        echoCancellation: false,
      },
    });
    const analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    analyser.fftSize = 2048;
    const buffer = new Float32Array(analyser.fftSize);
    let baseline = 0.015,
      last = -Infinity;
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      let peak = 0;
      for (const x of buffer) peak = Math.max(peak, Math.abs(x));
      if (peak > Math.max(0.09, baseline * 4) && performance.now() - last > 150)
        last = performance.now();
      baseline = 0.96 * baseline + 0.04 * peak;
    }, 15);
    return {
      age: () => performance.now() - last,
      stop: () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      },
    };
  } catch (e) {
    void ctx.close();
    throw e;
  }
}
export function capture(
  video: HTMLVideoElement,
  send: (frame: Frame, dropped: number) => boolean,
  age: () => number,
  canRead: () => boolean,
) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const native = typeof video.requestVideoFrameCallback === "function";
  let nativeKey=0,rafKey=0,stopped=false,lastNative=performance.now();
  let prev=-Infinity,dropped=0,lastDecoded=-1,lastPresented=-1;
  function read(now:number,meta?:VideoFrameCallbackMetadata) {
    if(stopped)return;
    if (video.readyState < 2 || !video.videoWidth) return;
    // Some mobile WebKit builds keep mediaTime at zero while presentedFrames
    // continues advancing. The frame callback itself is already a fresh-frame
    // signal, so use its wall clock as a safe timestamp fallback.
    if (meta?.presentedFrames !== undefined && meta.presentedFrames <= lastPresented) return;
    const rawTime = meta?.mediaTime;
    // A zero mediaTime is a known WebKit failure mode; only then use the
    // current playback clock or callback clock as an explicit fallback.
    const fallbackTime = video.currentTime > 0 ? video.currentTime * 1000 : now;
    const t = rawTime !== undefined && Number.isFinite(rawTime) && rawTime > 0
      ? rawTime * 1000
      : fallbackTime;
    if (!Number.isFinite(t) || t <= prev) return;
    const decoded=video.getVideoPlaybackQuality?.().totalVideoFrames;
    if(!meta&&decoded!==undefined&&decoded>0&&decoded===lastDecoded)return;
    if(decoded!==undefined&&decoded>0)lastDecoded=decoded;
    if (meta?.presentedFrames !== undefined && lastPresented >= 0)
      dropped += Math.max(0, meta.presentedFrames - lastPresented - 1);
    if (meta?.presentedFrames !== undefined) lastPresented = meta.presentedFrames;
    prev = t;
    if (!canRead()) {
      dropped++;
      return;
    }
    const scale = Math.min(
      1,
      1280 / Math.max(video.videoWidth, video.videoHeight),
    );
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.drawImage(video, 0, 0, w, h);
    if (
      !send(
        {
          camera: video.id,
          t,
          w,
          h,
          pixels: ctx.getImageData(0, 0, w, h).data,
          audio: t - age() + now - (meta?.expectedDisplayTime ?? now),
          presentedFrames: meta?.presentedFrames,
          droppedFrames: dropped,
        },
        dropped,
      )
    )
      dropped++;
  }
  function nativeLoop(now:number,meta:VideoFrameCallbackMetadata) {
    if(stopped)return;
    lastNative=now;nativeKey=video.requestVideoFrameCallback(nativeLoop);read(now,meta);
  }
  function animationLoop(now:number) {
    if(stopped)return;
    rafKey=requestAnimationFrame(animationLoop);
    // Some mobile browsers stop video callbacks after the preview is hidden.
    // Fall back only when that callback stalls; media timestamps still deduplicate frames.
    if(!native||now-lastNative>250)read(now);
  }
  if(native)nativeKey=video.requestVideoFrameCallback(nativeLoop);
  rafKey=requestAnimationFrame(animationLoop);
  read(performance.now());
  return ()=> {
    stopped=true;
    if(native)video.cancelVideoFrameCallback(nativeKey);
    cancelAnimationFrame(rafKey);
  };
}
