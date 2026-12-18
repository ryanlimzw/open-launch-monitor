import { useEffect,useRef,useState } from "react";
import { get,set } from "../storage/database";
import { DEFAULT_PREFERENCES,readPreferences,type MonitorPreferences } from "./preferences";
import { ELEVATED_DEFAULTS } from "../calibration/mount";
export type MountSettings={view:"level"|"elevated";height:number;groundDistance:number;mountConfirmed:boolean};
export function usePreferences() {
  const [values,change]=useState(DEFAULT_PREFERENCES),[mount,setMount]=useState<MountSettings>(ELEVATED_DEFAULTS);
  const [loaded,ready]=useState(false),[error,fail]=useState(""),[saving,busy]=useState(false);
  const current=useRef(values),queue=useRef(Promise.resolve()),revision=useRef(0),versions=useRef<Record<string,number>>({});
  useEffect(()=> {
    let alive=true;
    Promise.all([get("monitorPreferences"),get("mount")]).then(([p,m])=> {
      if(!alive)return;
      current.current=readPreferences(p);change(current.current);
      if(m&&["level","elevated"].includes(m.view)&&Number.isFinite(m.height)&&Number.isFinite(m.groundDistance))setMount(m);
    }).catch(()=>alive&&fail("Local preferences could not be loaded. Changes will be retried when saved."))
      .finally(()=>alive&&ready(true));
    return ()=>{alive=false;};
  },[]);
  function write(key:string,value:unknown) {
    const id=++revision.current;busy(true);fail("");
    const version=(versions.current[key]??0)+1;versions.current[key]=version;
    queue.current=queue.current.catch(()=>{}).then(()=>versions.current[key]===version?set(key,value):undefined).catch(()=>{
      fail("Could not save preferences on this device. Current choices still apply to this session.");
    }).finally(()=>{if(id===revision.current)busy(false);});
    return queue.current;
  }
  function update(patch:Partial<MonitorPreferences>) {
    current.current=readPreferences({...current.current,...patch});change(current.current);
    void write("monitorPreferences",current.current);
  }
  function updateMount(value:MountSettings) {setMount(value);return write("mount",value);}
  return {values,mount,update,updateMount,loaded,error,saving,flush:()=>queue.current};
}
