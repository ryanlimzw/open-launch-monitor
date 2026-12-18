import "fake-indexeddb/auto";
import { it,expect } from "vitest";
import { readPreferences,DEFAULT_PREFERENCES } from "../settings/preferences";
import { get,set,clear } from "../storage/database";
it("preserves muted sounds, manual light and practice choices when restored",async()=> {
  const expected={...DEFAULT_PREFERENCES,detectionSound:false,readySound:false,volume:.25,light:"on" as const,handsFree:false,diagnostics:true};
  await set("monitorPreferences",expected);
  expect(readPreferences(await get("monitorPreferences"))).toEqual(expected);
  await clear();
  expect(readPreferences(await get("monitorPreferences"))).toEqual(DEFAULT_PREFERENCES);
});
it("rejects malformed saved controls and clamps volume",()=> {
  expect(readPreferences({volume:NaN,light:"flashing",readySound:"yes"})).toEqual(DEFAULT_PREFERENCES);
  expect(readPreferences({volume:2}).volume).toBe(1);
  expect(readPreferences({volume:-1}).volume).toBe(0);
  expect(readPreferences(null)).toEqual(DEFAULT_PREFERENCES);
});
