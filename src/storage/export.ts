import { derived } from "../metrics";
import type { Shot } from "../types";
import { CAMERA_MODE_LABELS,normalizeCameraMode } from "../camera/mode";
export function csv(shots: Shot[]) {
  return [
    "timestamp,session,source,camera_mode,club,estimated_speed_m_s,estimated_angle_deg,estimated_direction_deg,modelled_carry_m,modelled_apex_m,modelled_time_s,modelled_offline_m,spin,confidence,projected,edited,calibration,conditions,warnings,player,setup,modelled_total_m,estimated_club_m_s,derived_smash_factor",
    ...shots.map((s) =>
      [
        s.date,
        s.session,
        s.camera,
        CAMERA_MODE_LABELS[normalizeCameraMode(s.cameraMode)],
        s.club,
        s.launch?.speed,
        s.launch?.angle,
        s.launch?.direction,
        s.flight?.carry,
        s.flight?.apex,
        s.flight?.time,
        s.flight?.offline,
        "Unavailable",
        s.confidence,
        s.launch?.projected,
        s.edited,
        JSON.stringify(s.c),
        JSON.stringify(s.env),
        s.warnings.join(" "),
        (s.player || "Owner").replace(/^[=+@-]/, "'$&"),
        s.c.quick ? "quick" : "manual",
        derived(s).total,
        derived(s).club,
        derived(s).smash,
      ]
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    ),
  ].join("\r\n");
}
export function download(shots: Shot[], format: "json" | "csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        format === "json"
          ? JSON.stringify(
              shots.map((s) => ({ ...s, derived: derived(s) })),
              null,
              2,
            )
          : csv(shots),
      ],
      { type: format === "json" ? "application/json" : "text/csv" },
    ),
  );
  a.download = "openlaunch." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
