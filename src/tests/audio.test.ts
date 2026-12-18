import { it,expect } from "vitest";
import { CueGate } from "../audio/cues";
it("signals detection before readiness and does not beep for every tracked frame",()=> {
  const gate=new CueGate();
  expect(gate.update(false,false,0)).toEqual([]);
  expect(gate.update(true,false,20)).toEqual(["detected"]);
  expect(gate.update(true,false,40)).toEqual([]);
  expect(gate.update(true,true,80)).toEqual(["ready"]);
  expect(gate.update(true,true,100)).toEqual([]);
});
it("suppresses flicker repeats and announces the next shot",()=> {
  const gate=new CueGate();
  expect(gate.update(true,true,0)).toEqual(["detected","ready"]);
  gate.update(false,false,100);
  expect(gate.update(true,true,200)).toEqual([]);
  gate.update(false,false,1500);
  expect(gate.update(true,true,2000)).toEqual(["detected","ready"]);
});
it("schedules one detection note and two ready notes after user audio unlock",async()=> {
  const {vi}=await import("vitest");
  const notes:{frequency:{value:number};start:ReturnType<typeof vi.fn>;stop:ReturnType<typeof vi.fn>;connect:ReturnType<typeof vi.fn>;disconnect:ReturnType<typeof vi.fn>;onended:null|(()=>void)}[]=[];
  class FakeAudio {
    state="suspended";currentTime=10;destination={};
    async resume(){this.state="running";}
    createOscillator(){const n={frequency:{value:0},start:vi.fn(),stop:vi.fn(),connect:vi.fn(),disconnect:vi.fn(),onended:null};notes.push(n);return n;}
    createGain(){return {gain:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()};}
  }
  vi.stubGlobal("AudioContext",FakeAudio);
  try {
    const {unlockSound,playCue}=await import("../audio/cues");
    expect(await unlockSound()).toBe(true);
    playCue("detected");expect(notes).toHaveLength(1);
    playCue("ready");expect(notes).toHaveLength(3);
    playCue("ready",0);expect(notes).toHaveLength(3);
    expect(notes.map(n=>n.frequency.value)).toEqual([620,880,1175]);
    expect(notes[1].start).toHaveBeenCalledWith(10);
    expect(notes[2].start).toHaveBeenCalledWith(10.17);
  } finally {vi.unstubAllGlobals();}
});
