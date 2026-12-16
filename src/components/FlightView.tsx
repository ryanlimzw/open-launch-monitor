import { useEffect, useRef } from "react";
import type { Flight, Shot } from "../types";
export function FlightView({
  flight,
  replay,
  shots,
}: {
  flight?: Flight | null;
  replay?: number;
  shots?: Shot[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!,
      start = performance.now();
    let id = 0;
    const rows = shots?.filter((s) => s.flight?.offline != null) ?? [];
    function draw(now: number) {
      ctx.clearRect(0, 0, 720, 260);
      ctx.strokeStyle = "#27373b";
      ctx.lineWidth = 1;
      for (let i = 0; i < 720; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 260);
        ctx.stroke();
      }
      for (let i = 20; i <= 260; i += 40) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(720, i);
        ctx.stroke();
      }
      function dot(x: number, y: number) {
        ctx.fillStyle = "#bcfa68";
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, 7);
        ctx.fill();
      }
      if (flight) {
        const f = flight,
          ratio = matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 1
            : Math.max(0, Math.min(1, (now - start) / 1800));
        const max = Math.max(1, ...f.path.map((p) => Math.abs(p[0])));
        const xy = ([x, y]: number[]) =>
          [
            30 + (x / max) * 660,
            230 - (y / Math.max(0.01, f.apex)) * 190,
          ] as const;
        ctx.strokeStyle = "#baf970";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        const end = Math.floor((f.path.length - 1) * ratio);
        for (let i = 0; i <= end; i++) ctx.lineTo(...xy(f.path[i]));
        ctx.stroke();
        ctx.setLineDash([]);
        dot(...xy(f.path[end]));
        if (ratio < 1) id = requestAnimationFrame(draw);
      } else {
        ctx.fillStyle = "#829797";
        ctx.fillRect(359, 0, 2, 260);
        const max = Math.max(1, ...rows.map((s) => s.flight!.carry)),
          width = Math.max(
            10,
            ...rows.map((s) => Math.abs(s.flight!.offline!)),
          );
        for (const s of rows)
          dot(
            360 + (s.flight!.offline! / width) * 320,
            240 - (s.flight!.carry / max) * 210,
          );
      }
    }
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [flight, replay, shots]);
  return (
    <div>
      <canvas
        className="w-full rounded-xl bg-[#0a1214]"
        width="720"
        height="260"
        ref={canvas}
      />
      <small>
        {flight
          ? "Modelled side view · height exaggerated"
          : "Top view · target ↑ · lateral scale expanded · " +
            shots?.filter((s) => s.flight?.offline != null).length +
            " shots with direction"}
      </small>
    </div>
  );
}
