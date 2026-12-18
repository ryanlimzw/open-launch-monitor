import {
  ArrowRight,
  Play,
  TriangleAlert,
  ScanLine,
  ShieldCheck,
  Sun,
} from "lucide-react";
export function Welcome({
  companion, quick,
  start,
  demo,
}: {
  companion: () => void;
  quick: () => void;
  start: () => void;
  demo: () => void;
}) {
  return (
    <>
      <section className="hero">
        <div className="art" />
        <div className="intro">
          <div className="eyebrow">
            <span className="led" /> CAMERA LAUNCH MONITOR
          </div>
          <h1>
            Track your
            <br />
            <em>ball flight.</em>
          </h1>
          <p>
            Mount your phone on a tripod. Quick Start automatically finds the ball and saves valid shots.
            Review estimated speed, launch angle and modelled carry after every
            shot.
          </p>
          <div className="row mt-6">
            <button className="primary" onClick={quick}>
              Quick Start <ArrowRight size={19} />
            </button>
            <button onClick={companion}>Companion</button>
            <button onClick={start}>Manual setup</button>
            <button onClick={demo}>
              <Play size={16} /> Try demo
            </button>
          </div>
        </div>
      </section>
      <div className="grid md:grid-cols-2 gap-4 mt-4">
        <section>
          <h2>
            <ScanLine /> Camera setup
          </h2>
          <p>
            Face the golfer with the ball between you and the golfer. The shot
            should travel across the screen.
          </p>
          <div className="hint">
            <Sun size={18} /> Use good lighting and a secure tripod or mount.
          </div>
        </section>
        <section>
          <h2>
            <TriangleAlert className="text-amber-300" /> Before you swing
          </h2>
          <p>
            Keep the phone behind and safely away from the hitting area. Confirm
            that no person is in the ball’s flight path.
          </p>
          <p>
            Do not use the application where a device could be struck by a club
            or ball.
          </p>
        </section>
      </div>
      <footer>
        <ShieldCheck size={18} /> On-device detection · Experimental estimates
        · Camera requires HTTPS or localhost
      </footer>
    </>
  );
}
