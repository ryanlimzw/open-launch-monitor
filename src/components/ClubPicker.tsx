import { useEffect, useState } from "react";
import { clubs, readClub } from "../metrics";
import type { Monitor } from "./Controls";
export function ClubPicker({
  m,
  club,
  pick,
  scanning,
  scan,
}: {
  m: Monitor;
  club: string;
  pick: (v: string) => void;
  scanning: boolean;
  scan: (v: boolean) => void;
}) {
  const [hint, say] = useState("");
  useEffect(() => {
    if (!scanning) return;
    let closed = false,
      worker: import("tesseract.js").Worker | undefined;
    async function run() {
      say("Loading on-device reader…");
      const { createWorker, OEM, PSM } = await import("tesseract.js");
      if (closed) return;
      const path = location.origin + "/ocr/";
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: path + "worker.min.js",
        corePath: path + "tesseract-core-lstm.wasm.js",
        langPath: path.slice(0, -1),
        cacheMethod: "none",
        workerBlobURL: false,
        errorHandler: () => {
          if (!closed) say("Reader unavailable. Select manually.");
        },
      });
      if (closed) {
        await worker.terminate();
        return;
      }
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
        tessedit_char_whitelist: "0123456789IPGSLWDRVE°",
      });
      const cv = document.createElement("canvas");
      cv.width = 480;
      cv.height = 240;
      const ctx = cv.getContext("2d")!;
      let last: string | null = null;
      for (let i = 0; i < 30 && !closed; i++) {
        const v = m.video.current;
        if (!v || !v.videoWidth) break;
        const w = v.videoWidth,
          h = v.videoHeight;
        cv.height = Math.round((480 * (h * 0.25)) / (w * 0.4));
        ctx.filter = "grayscale(1) contrast(180%)";
        ctx.drawImage(
          v,
          w * 0.3,
          h * 0.375,
          w * 0.4,
          h * 0.25,
          0,
          0,
          480,
          cv.height,
        );
        const { data } = await worker.recognize(cv);
        if (closed) return;
        const label = data.confidence >= 65 ? readClub(data.text) : null;
        if (label && label === last) {
          pick(label);
          say("Detected " + label + " · Verify before arming");
          scan(false);
          return;
        }
        last = label;
        say(
          label
            ? "Hold still to confirm " + label
            : "Centre only the upright club marking in the box.",
        );
        await new Promise((r) => setTimeout(r, 350));
      }
      if (!closed) {
        say("No reliable match. Select your club manually.");
        scan(false);
      }
    }
    run().catch(() => {
      if (!closed) {
        say("Reader unavailable. Select your club manually.");
        scan(false);
      }
    });
    return () => {
      closed = true;
      void worker?.terminate();
    };
  }, [scanning]);
  return (
    <div className="clubpick">
      <label>
        Club
        <select
          value={club}
          disabled={scanning || m.stage === "armed" || m.stage === "tracking"}
          onChange={(e) => {
            pick(e.target.value);
            say("");
          }}
        >
          {clubs.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {!m.demo && m.stage === "ready" && !m.waiting && (
        <>
          <button onClick={() => scan(!scanning)}>
            {scanning ? "Cancel scan" : "Scan club"}
          </button>
          {hint && <small role="status">{hint}</small>}
        </>
      )}
    </div>
  );
}
