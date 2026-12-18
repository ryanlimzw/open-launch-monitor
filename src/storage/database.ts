import { openDB } from "idb";
import type { Shot } from "../types";
import { normalizeCameraMode } from "../camera/mode";
export function normalizeShot(value: Shot): Shot { return { ...value, cameraMode: normalizeCameraMode((value as Partial<Shot>).cameraMode) }; }
const db = () =>
  openDB("openlaunch", 1, {
    upgrade(d) {
      d.createObjectStore("shots", { keyPath: "id" });
      d.createObjectStore("settings");
    },
  });
export async function all(): Promise<Shot[]> {
  return (await (await db()).getAll("shots")).map(normalizeShot).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
}
export async function save(s: Shot) {
  await (await db()).put("shots", normalizeShot(s));
}
export async function set(key: string, value: unknown) {
  await (await db()).put("settings", value, key);
}
export async function get(key: string) {
  return (await db()).get("settings", key);
}
export async function clear() {
  const tx = (await db()).transaction(["shots", "settings"], "readwrite");
  await Promise.all([
    tx.objectStore("shots").clear(),
    tx.objectStore("settings").clear(),
    tx.done,
  ]);
}
