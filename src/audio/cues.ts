export type Cue = "detected" | "ready";
export class CueGate {
  private present=false;private armed=false;
  private lastDetected=-Infinity;private lastReady=-Infinity;
  update(present:boolean,armed:boolean,now:number):Cue[] {
    const cues:Cue[]=[];
    if(present&&!this.present&&now-this.lastDetected>=1000){cues.push("detected");this.lastDetected=now;}
    if(present&&armed&&!this.armed&&now-this.lastReady>=1000){cues.push("ready");this.lastReady=now;}
    this.present=present;this.armed=present&&armed;
    return cues;
  }
}
let context:AudioContext|undefined;
export function soundReady(){return context?.state==="running";}
export async function unlockSound():Promise<boolean> {
  try {context??=new AudioContext();await context.resume();return soundReady();}
  catch{return false;}
}
export function playCue(cue:Cue,volume=1) {
  const level=Number.isFinite(volume)?Math.max(0,Math.min(1,volume)):0;
  if(level===0)return;
  if(!context||context.state!=="running")return;
  const ctx=context;
  const notes=cue==="detected"?[{hz:620,at:0,length:.09}]:[{hz:880,at:0,length:.1},{hz:1175,at:.17,length:.15}];
  for(const note of notes) {
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+note.at;
    oscillator.type="sine";oscillator.frequency.value=note.hz;
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.13*level,start+.008);
    gain.gain.exponentialRampToValueAtTime(.001,start+note.length);
    oscillator.connect(gain);gain.connect(ctx.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start(start);oscillator.stop(start+note.length+.01);
  }
}
