import type { Point } from "../types";
// The coarse local matcher uses a 0.1-diameter grid; do not classify
// one grid step of localization uncertainty as physical ball movement.
export class BallMotionGate {
  private anchor?:Point;private lastT=-Infinity;private quiet=0;private moving=false;
  update(p:(Point&{diameter:number})|undefined,t:number) {
    if(!p){this.anchor=undefined;this.quiet=0;this.moving=false;return false;}
    if(t<=this.lastT)return this.moving;
    if(!this.anchor||t-this.lastT>250){this.anchor=p;this.quiet=1;this.moving=false;}
    else if(Math.hypot(p.x-this.anchor.x,p.y-this.anchor.y)>Math.max(3,p.diameter*.12)) {
      this.anchor=p;this.quiet=0;this.moving=true;
    } else {this.quiet++;if(this.quiet>=2)this.moving=false;}
    this.lastT=t;return this.moving;
  }
}
