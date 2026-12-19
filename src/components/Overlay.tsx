import { useEffect, useRef } from "react";
import type { Calibration, Point, Status } from "../types";
import { imagePoint } from "../rendering/coordinates";
import { rad, scale, dist } from "../calibration/projection";
import { smooth } from "../tracking/graph";
import { applyLivePose, dtlOverlayColor } from "../calibration/dtl";
import type { DtlPose, DtlPoseStatus } from "../types";
export function Overlay({
  w,
  h,
  c,
  s,
  debug,
  mode,
  onPoint,
  replay,
  adjust,
  dtlPose,
}: {
  w: number;
  h: number;
  c: Calibration;
  s: Status;
  debug: boolean;
  mode: string;
  onPoint: (p: Point, index: number) => void;
  replay: number;
  adjust: number;
  dtlPose?: DtlPose & { imuStatus: DtlPoseStatus };
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef(-2);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!,
      start = performance.now(),
      unit = Math.max(w, h) / 700;
    let id = 0;
    function draw(now: number) {
      ctx.clearRect(0, 0, w, h);
      if (c.dtl) {
        const live = dtlPose ? applyLivePose(c.dtl, dtlPose) : c.dtl;
        const values = [live.origin.x, live.origin.y, live.refs.origin.x, live.refs.origin.y, live.refs.targetEnd.x, live.refs.targetEnd.y, live.ballDiameterPx];
        if (!values.every(Number.isFinite)) { ctx.fillText("DTL overlay unavailable", 12 * unit, 24 * unit); return; }
        const color = dtlOverlayColor(live.badge); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2 * unit; ctx.font = "bold " + 13 * unit + "px sans-serif";
        ctx.setLineDash([8 * unit, 6 * unit]); ctx.beginPath(); ctx.moveTo(live.refs.origin.x, live.refs.origin.y); ctx.lineTo(live.refs.targetEnd.x, live.refs.targetEnd.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(live.origin.x, live.origin.y, Math.max(12 * unit, live.ballDiameterPx / 2 + 3 * unit), 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(live.origin.x - 14 * unit, live.origin.y); ctx.lineTo(live.origin.x + 14 * unit, live.origin.y); ctx.moveTo(live.origin.x, live.origin.y - 14 * unit); ctx.lineTo(live.origin.x, live.origin.y + 14 * unit); ctx.stroke();
        for (const p of [live.refs.origin, live.refs.targetEnd]) { ctx.beginPath(); ctx.arc(p.x, p.y, 4 * unit, 0, Math.PI * 2); ctx.fill(); } return;
      }
      const trail = s.addressTrack ?? [];
      if (!s.track.length && trail.length > 1) {
        ctx.strokeStyle = "#ffc477";
        ctx.lineWidth = 2 * unit;
        for (let i=1;i<trail.length;i++) {
          ctx.setLineDash((trail[i].t-trail[i-1].t>150 || Math.hypot(trail[i].x-trail[i-1].x,trail[i].y-trail[i-1].y)>trail[i].diameter*3) ? [5*unit,4*unit] : []);
          ctx.beginPath();ctx.moveTo(trail[i-1].x,trail[i-1].y);ctx.lineTo(trail[i].x,trail[i].y);ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      if (!s.track.length && s.addressBall) {
        ctx.strokeStyle="#ffc477";
        ctx.beginPath();ctx.arc(s.addressBall.x,s.addressBall.y,s.addressBall.diameter/2,0,Math.PI*2);ctx.stroke();
      }
      if (c.x < 0 || (!s.present && !s.track.length)) return;
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = "#c1ff69";
      ctx.fillStyle = "#c1ff69";
      ctx.font = "bold " + 13 * unit + "px sans-serif";
      const line = (a: Point, b: Point) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      };
      const circle = (p: Point, r: number, fill = false) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        fill ? ctx.fill() : ctx.stroke();
      };
      const d = Math.max(6, scale(c) * 0.04267 || s.diameter);
      if (!c.manualAddress) circle(c, Math.max(12 * unit, d));
      if (!s.track.length) {
        ctx.setLineDash([6 * unit, 5 * unit]);
        line(c, {
          x: c.x + c.sign * w,
          y:
            c.y +
            w * (c.sign * Math.tan(c.roll * rad) - Math.tan(c.target * rad)),
        });
        ctx.strokeStyle = "#ffffffca";
        const y = c.y + d / 2;
        line(
          { x: 0, y: y - c.x * Math.tan(c.roll * rad) },
          { x: w, y: y + (w - c.x) * Math.tan(c.roll * rad) },
        );
        ctx.setLineDash([]);
        circle(c, d / 2);
        for (const p of c.ends) circle(p, 5 * unit, true);
        if (c.ends.length === 2) line(c.ends[0], c.ends[1]);
      }
      const points = mode ? "editing" : replay ? "replay" : "live";
      const t = points === "live" ? smooth(s.track) : s.track;
      const n =
        points === "replay"
          ? Math.min(t.length, Math.floor((now - start) / 95) + 1)
          : t.length;
      for (let i = 0; i < n; i++) {
        const a = t[i - 1] ?? c,
          b = t[i];
        ctx.setLineDash(
          b.manual ||
            (a && "manual" in a && a.manual) ||
            (i > 0 && b.t - t[i - 1].t > 1500 / s.fps)
            ? [5 * unit, 4 * unit]
            : [],
        );
        line(a, b);
        ctx.setLineDash([]);
        circle(b, (mode ? 6 : 3) * unit, true);
        if (debug)
          ctx.fillText(
            Math.round(b.score * 100) + "%",
            b.x - 10 * unit,
            b.y - 10 * unit,
          );
      }
      if (n < t.length) id = requestAnimationFrame(draw);
      else if (n >= 2) {
        const a = t[n - 1],
          b = t[n - 2],
          angle = Math.atan2(b.y - a.y, Math.abs(a.x - b.x)) + adjust * rad;
        ctx.setLineDash([7 * unit, 6 * unit]);
        line(a, {
          x: a.x + c.sign * w * Math.cos(angle),
          y: a.y - w * Math.sin(angle),
        });
        ctx.setLineDash([]);
      }
    }
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [w, h, c, s, debug, mode, replay, adjust, dtlPose?.pitchDeg, dtlPose?.rollDeg, dtlPose?.headingDeg, dtlPose?.imuStatus]);
  return (
    <canvas
      aria-label="Ball and launch guides"
      ref={ref}
      width={w}
      height={h}
      className="absolute inset-0 w-full h-full"
      style={{ touchAction: mode ? "none" : "auto" }}
      onPointerDown={(e) => {
        if (!mode) return;
        const p = imagePoint(
          e.clientX,
          e.clientY,
          e.currentTarget.getBoundingClientRect(),
          w,
          h,
        );
        let idx = -1;
        s.track.forEach((v, i) => {
          if (idx < 0 || dist(v, p) < dist(s.track[idx], p)) idx = i;
        });
        if (mode === "Move" && idx < 0) return;
        drag.current = idx;
        e.currentTarget.setPointerCapture(e.pointerId);
        onPoint(p, idx);
      }}
      onPointerMove={(e) => {
        if (mode === "Move" && drag.current >= 0)
          onPoint(
            imagePoint(
              e.clientX,
              e.clientY,
              e.currentTarget.getBoundingClientRect(),
              w,
              h,
            ),
            drag.current,
          );
      }}
      onLostPointerCapture={() => (drag.current = -2)}
    />
  );
}
