import { VisionProcessor } from "./visionProcessor";
import type { Message } from "../types";
const processor=new VisionProcessor();
self.onmessage=({data}:MessageEvent<Message>)=>{
  const reply=processor.process(data);
  if(reply)self.postMessage(reply);
};
