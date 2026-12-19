import type { NormalizedBox } from "../types";
import { DEFAULT_SEARCH_BOX,validSearchBox } from "../vision/region";
import { DEFAULT_CAMERA_MODE,normalizeCameraMode,type CameraMode } from "../camera/mode";
export type LightMode = "off" | "auto" | "on";
export type MonitorPreferences = {
  searchBox:NormalizedBox|null;
  detectionSound:boolean;readySound:boolean;volume:number;
  light:LightMode;diagnostics:boolean;handsFree:boolean;cameraMode:CameraMode;rollingShutterMs:number;dtlLensHeightCm:number;
};
export const DEFAULT_PREFERENCES:MonitorPreferences={searchBox:DEFAULT_SEARCH_BOX,detectionSound:true,readySound:true,volume:.8,light:"auto",diagnostics:false,handsFree:true,cameraMode:DEFAULT_CAMERA_MODE,rollingShutterMs:0,dtlLensHeightCm:150};
export function readPreferences(raw:unknown):MonitorPreferences {
  const v=(raw&&typeof raw==="object"?raw:{}) as Partial<MonitorPreferences>;
  const bool=(k:keyof MonitorPreferences)=>typeof v[k]==="boolean"?v[k]:DEFAULT_PREFERENCES[k];
  return {searchBox:v.searchBox===null?null:validSearchBox(v.searchBox)?v.searchBox:DEFAULT_SEARCH_BOX,detectionSound:bool("detectionSound") as boolean,readySound:bool("readySound") as boolean,
    diagnostics:bool("diagnostics") as boolean,handsFree:bool("handsFree") as boolean,cameraMode:normalizeCameraMode(v.cameraMode),
    volume:typeof v.volume==="number"&&Number.isFinite(v.volume)?Math.max(0,Math.min(1,v.volume)):DEFAULT_PREFERENCES.volume,
    rollingShutterMs:typeof v.rollingShutterMs==="number"&&Number.isFinite(v.rollingShutterMs)&&v.rollingShutterMs>=0?v.rollingShutterMs:DEFAULT_PREFERENCES.rollingShutterMs,
    dtlLensHeightCm:typeof v.dtlLensHeightCm==="number"&&Number.isFinite(v.dtlLensHeightCm)&&v.dtlLensHeightCm>=10&&v.dtlLensHeightCm<=1000?v.dtlLensHeightCm:150,
    light:["auto","on","off"].includes(v.light as string)?v.light!:DEFAULT_PREFERENCES.light};
}
