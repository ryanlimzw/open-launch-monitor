import { Star } from "lucide-react";
import { createContext, useContext } from "react";
import { display } from "../units";
import type { ShotMetrics } from "../metrics";
import { derived } from "../metrics";
export const Pin = createContext({
  favorite: "Launch angle",
  pin: (_key: string) => {},
});
export function Dashboard({
  shot,
  metric,
}: {
  shot?: ShotMetrics | null;
  metric: boolean;
}) {
  const { favorite, pin } = useContext(Pin);
  const l = shot?.launch,
    f = shot?.flight,
    u = metric ? "m" : "yd",
    speed = metric ? "m/s" : "mph",
    extra = derived(shot);
  const entries: [string, number | null | undefined, string, string][] = [
    ["Launch angle", l?.angle, "°", "Estimated"],
    [
      "Ball speed",
      l?.speed,
      speed,
      l?.projected ? "Projected estimate" : "Estimated",
    ],
    ["Launch direction", l?.direction, "°", "Estimated"],
    ["Carry distance", f?.carry, u, "Modelled"],
    ["Total distance", extra.total, u, "Modelled"],
    ["Apex", f?.apex, u, "Modelled"],
    ["Spin rate", null, "rpm", ""],
    ["Club speed", extra.club, speed, "Projected estimate"],
    ["Smash factor", extra.smash, "", "Derived"],
  ];
  return (
    <div className="tiles">
      {entries
        .sort((a, b) => Number(b[0] === favorite) - Number(a[0] === favorite))
        .map(([key, v, unit, kind]) => {
          const selected = key === favorite;
          return (
            <button
              key={key}
              className={"tile " + (selected ? "featured" : "")}
              aria-label={"Feature " + key}
              aria-pressed={selected}
              onClick={() => pin(key)}
            >
              <Star size={16} fill={selected ? "currentColor" : "none"} />
              <span>{key}</span>
              <b className={v == null ? "empty" : ""}>
                {v == null
                  ? shot || key === "Spin rate"
                    ? "Unavailable"
                    : "—"
                  : unit === ""
                    ? v.toFixed(2)
                    : display(v, unit === "°" || metric, unit === speed)}{" "}
                {v != null && <small>{unit}</small>}
              </b>
              <small>{v != null ? kind : " "}</small>
            </button>
          );
        })}
    </div>
  );
}
