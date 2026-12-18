import type { NormalizedBox } from "../types";
import { DEFAULT_SEARCH_BOX,validSearchBox } from "../vision/region";
export type LightMode = "off" | "auto" | "on";
export type MonitorPreferences = {
  searchBox:NormalizedBox|null;
  detectionSound:boolean;readySound:boolean;volume:number;
  light:LightMode;diagnostics:boolean;handsFree:boolean;
};
export const DEFAULT_PREFERENCES:MonitorPreferences={searchBox:DEFAULT_SEARCH_BOX,detectionSound:true,readySound:true,volume:.8,light:"auto",diagnostics:false,handsFree:true};
export function readPreferences(raw:unknown):MonitorPreferences {
  const v=(raw&&typeof raw==="object"?raw:{}) as Partial<MonitorPreferences>;
  const bool=(k:keyof MonitorPreferences)=>typeof v[k]==="boolean"?v[k]:DEFAULT_PREFERENCES[k];
  return {searchBox:v.searchBox===null?null:validSearchBox(v.searchBox)?v.searchBox:DEFAULT_SEARCH_BOX,detectionSound:bool("detectionSound") as boolean,readySound:bool("readySound") as boolean,
    diagnostics:bool("diagnostics") as boolean,handsFree:bool("handsFree") as boolean,
    volume:typeof v.volume==="number"&&Number.isFinite(v.volume)?Math.max(0,Math.min(1,v.volume)):DEFAULT_PREFERENCES.volume,
    light:["auto","on","off"].includes(v.light as string)?v.light!:DEFAULT_PREFERENCES.light};
}
