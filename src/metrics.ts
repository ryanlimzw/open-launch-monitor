import type { Shot } from "./types";
export type ShotMetrics = Pick<Shot,"launch"|"flight"|"edited"> & {
  status: Pick<Shot["status"],"clubSpeed"|"fps">
};
export function derived(s?: ShotMetrics | null) {
  const total = s?.flight ? s.flight.carry + s.flight.roll : null;
  const v = s?.status.clubSpeed;
  const club = s?.launch && v && !s.edited && s.status.fps >= 45 ? v : null;
  const smash = club && s?.launch ? s.launch.speed / club : null;
  if (smash == null || smash < 0.3 || smash > 1.65)
    return { total, club: null, smash: null };
  return { total, club, smash };
}
export const clubs = [
  "Driver",
  "3 Wood",
  "5 Wood",
  "7 Wood",
  "Hybrid",
  ...Array.from({ length: 8 }, (_, i) => i + 2 + " Iron"),
  "PW",
  "GW",
  "SW",
  "LW",
  ...Array.from({ length: 21 }, (_, i) => 44 + i + "° Wedge"),
];
export function readClub(label: string) {
  const key = label.toUpperCase().replace(/[\s°]/g, "");
  if (/^[2-9]I?$/.test(key)) return key[0] + " Iron";
  if (/^[357]W$/.test(key)) return key[0] + " Wood";
  if (/^[PGSL]W$/.test(key)) return key;
  if (["D", "1W", "DRIVER"].includes(key)) return "Driver";
  if (/^\d\d$/.test(key) && +key >= 44 && +key <= 64) return key + "° Wedge";
  return null;
}
