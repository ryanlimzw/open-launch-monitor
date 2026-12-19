import { useState } from "react";
import { ArrowRight, Scan, Volume2, Flashlight } from "lucide-react";
import { cameraSetupCopy,type CameraMode } from "../camera/mode";
export function Guide({ done, mode = "side-on" }: { done: (hide: boolean) => void; mode?: CameraMode }) {
  const [page, next] = useState(0);
  const setup = cameraSetupCopy(mode);
  const cards = page
    ? [
        [
          "Show the marking",
          "Choose Scan club before arming. Fill the box with the upright number or letters on the sole.",
        ],
        [
          "Check the match",
          "Two matching reads select the club. For a bare number we assume an iron or wedge loft. Choose woods manually if unmarked.",
        ],
        [
          "Keep it clean",
          "Wipe the marking and avoid reflections. You can always select the club yourself.",
        ],
      ]
    : mode === "dtl" ? [
        ["Position your phone", setup.position], ["Frame one ball", setup.frame], ["Phone distance", setup.distance], ["Lens height", setup.lens], ["Align without tape", setup.align], ["Safe range setup", setup.safety],
      ] : [
        [
          "Position your phone",
          setup.position,
        ],
        [
          "Frame one ball",
          setup.frame,
        ],
        [
          "Green border. Ping. Ready.",
          "Wait for the automatically selected ball guide and Armed label before hitting. Hands-free practice reacquires the next ball anywhere in frame. Camera steadiness is not a software gate; tripod placement is required.",
        ],
      ];
  return (
    <div className="layout guide">
      <section>
        <div className="eyebrow">Quick start · 0{page + 1} / 02</div>
        <h2>{page ? "Identify your club" : setup.title}</h2>
        <svg
          viewBox="0 0 480 260"
          role="img"
          aria-label={
            page
              ? "A wedge marked 52 degrees in the scan frame"
              : mode === "dtl" ? "Portrait phone on a tripod behind the ball looking down the target line" : "Overhead view of golfer, ball and phone facing across the target line"
          }
        >
          <defs>
            <pattern
              id="grid"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <path d="M32 0H0V32" stroke="#28393e" fill="none" />
            </pattern>
            <linearGradient id="steel" x2=".8" y2="1">
              <stop stopColor="#829197" />
              <stop offset=".55" stopColor="#f4f8fa" />
              <stop offset="1" stopColor="#69777e" />
            </linearGradient>
          </defs>
          <rect width="480" height="260" rx="14" fill="#091215" />
          <rect width="480" height="260" fill="url(#grid)" />
          {page ? (
            <>
              <path d="M110 -5L251 80" stroke="url(#steel)" strokeWidth="18" />
              <path
                d="M240 66q47 3 62 47l-28 91q-57 32-120-21l78-77z"
                fill="url(#steel)"
              />
              <text
                x="202"
                y="175"
                fontSize="39"
                fontWeight="bold"
                fill="#142124"
              >
                52°
              </text>
              <path
                d="M167 145v-26h26m72 0h26v26m0 22v26h-26m-72 0h-26v-26"
                stroke="#9ef36a"
                fill="none"
                strokeWidth="4"
              />
            </>
          ) : (
            <>
              <ellipse cx="198" cy="38" rx="55" ry="19" fill="#73858a" />
              <circle cx="200" cy="43" r="20" fill="url(#steel)" />
              <path
                d="M185 50L145 66l43 49"
                stroke="#bac8cb"
                strokeWidth="6"
                fill="none"
              />
              <path
                d="M210 114H442l-12-9m12 9-12 9"
                stroke="#ff5260"
                strokeWidth="4"
                fill="none"
              />
              <text x="318" y="97" fill="white">
                Target line
              </text>
              <path d="M200 225L110 94H290Z" fill="#a8fa6e" opacity=".14" />
              <circle cx="200" cy="114" r="9" fill="white" />
              <rect
                x="177"
                y="92"
                width="46"
                height="46"
                rx="8"
                fill="none"
                stroke="#86fa8d"
                strokeWidth="2"
              />
              <rect
                x="149"
                y="209"
                width="102"
                height="34"
                rx="8"
                fill="#283a40"
                stroke="white"
              />
              <text x="174" y="232" fill="white">
                Phone
              </text>
              <text x="295" y="191" fill="#c0fa68">
                Face-on view
              </text>
            </>
          )}
        </svg>
        <p>
          {page
            ? "Club recognition runs on this device. No camera images are uploaded."
            : mode === "dtl" ? "Portrait DTL calibration is automatic: place the ball on a tee, mat, or grass, enable phone tilt sensors when asked, and wait for the trust overlay." : "Select left or right hand and target direction separately during calibration."}
        </p>
      </section>
      <div>
        {cards.map(([title, copy], i) => (
          <section key={title}>
            <h2>
              <span>{i + 1}</span>
              {title}
            </h2>
            <p>{copy}</p>
          </section>
        ))}
        {page === 1 && (
          <p>
            <Flashlight size={18} /> Optional torch guidance on supported
            phones. Solid means aligned, slow pulsing means adjust, off means no
            ball. <Volume2 size={18} /> Sound can be muted.
          </p>
        )}
        <div className="row mt-4">
          {page ? (
            <>
              <button onClick={() => next(0)}>Back</button>
              <button onClick={() => done(true)}>Don’t show again</button>
              <button className="primary" onClick={() => done(false)}>
                Done
              </button>
            </>
          ) : (
            <button className="primary" onClick={() => next(1)}>
              <Scan size={18} /> Next <ArrowRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
