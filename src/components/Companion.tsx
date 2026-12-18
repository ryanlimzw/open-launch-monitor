import type { ShotMetrics } from "../metrics";
import { useEffect, useRef, useState } from "react";
import type { DataConnection, Peer } from "peerjs";
import type { useMonitor } from "../camera/useMonitor";
import type { NormalizedBox, Shot } from "../types";
import { validSearchBox, DEFAULT_SEARCH_BOX } from "../vision/region";
import { hasMountCalibration } from "../calibration/mount";
import { SearchRegion } from "./SearchRegion";
import { Dashboard } from "./Dashboard";

type Props = {
  host: boolean;
  m: ReturnType<typeof useMonitor>;
  metric: boolean;
  shot: Shot | null;
  apply: (b: NormalizedBox | null) => void;
  blocked: boolean;
};
type Update = {
  status: string;
  editable: boolean;
  mounted: boolean;
  canArm: boolean;
  shot: (ShotMetrics & Pick<Shot, "date" | "club" | "warnings">) | null;
  box?: NormalizedBox | null;
  image?: string;
  ball?: number[];
};
const id = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
function editable({ m, blocked }: Props) {
  return (
    !blocked &&
    !m.paused &&
    !m.stalled &&
    !m.armPending &&
    ["ready", "armed"].includes(m.stage)
  );
}
function snapshot(
  props: Props,
  canvas: HTMLCanvasElement,
  preview: boolean,
): Update {
  const { m, shot } = props,
    { s, c, stage } = m,
    video = m.video.current;
  const status = m.paused
    ? "Paused"
    : m.stalled
      ? "Camera stalled"
      : stage === "tracking"
        ? "Tracking"
        : stage === "result"
          ? "Shot review"
          : s.ballMoving
            ? "Ball moving"
            : stage === "armed" && s.present
              ? "Armed · Ready to hit"
              : m.armPending
                ? "Arming"
                : s.present
                  ? s.readyToArm
                    ? "Ball detected · ready to arm"
                    : s.guidance || "Confirming ball"
                  : s.guidance || "Searching for ball";
  const update: Update = {
    canArm: editable(props) && stage === "ready" && !!s.readyToArm,
    status,
    editable: editable(props),
    mounted: hasMountCalibration(c),
    box: c.searchBox,
    shot: shot && {
      date: shot.date,
      club: shot.club,
      warnings: shot.warnings,
      launch: shot.launch,
      flight: shot.flight,
      edited: shot.edited,
      status: { fps: shot.status.fps, clubSpeed: shot.status.clubSpeed },
    },
  };
  if (
    preview &&
    video &&
    video.readyState >= 2 &&
    stage !== "tracking" &&
    !props.blocked &&
    !m.stalled
  ) {
    const scale = 480 / Math.max(video.videoWidth, video.videoHeight);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas
      .getContext("2d")!
      .drawImage(video, 0, 0, canvas.width, canvas.height);
    update.image = canvas.toDataURL("image/jpeg", 0.55);
    const p = s.addressBall;
    if (p)
      update.ball = [p.x / m.size[0], p.y / m.size[1], p.diameter / m.size[0]];
  }
  return update;
}
export function Companion(props: Props) {
  const { host, metric } = props,
    latest = useRef(props);
  latest.current = props;
  const [code, setCode] = useState(""),
    [session, start] = useState(""),
    [message, setMessage] = useState(""),
    [connected, setConnected] = useState(false);
  const [setup, showSetup] = useState(false),
    [data, setData] = useState<Update>();
  const channel = useRef<DataConnection | null>(null);
  useEffect(() => {
    if (!host && connected) channel.current?.send({ preview: setup });
  }, [setup, connected, host]);
  useEffect(() => {
    if (!session) return;
    let peer: Peer | undefined,
      closed = false,
      preview = false,
      timer = 0;
    const cleanup = () => {
      closed = true;
      clearInterval(timer);
      channel.current = null;
      peer?.destroy();
    };
    const fail = () => {
      if (closed) return;
      cleanup();
      setMessage(
        "Connection lost or unavailable. Check the code and internet, use the same Wi-Fi and pair again.",
      );
      start("");
      setConnected(false);
      setData(undefined);
    };
    const timeout = setTimeout(fail, host ? 120000 : 20000);
    function attach(link: DataConnection) {
      if (channel.current) {
        link.close();
        return;
      }
      channel.current = link;
      link.on("error", fail);
      link.on("close", fail);
      let seen = Date.now();
      link.on("data", (packet: unknown) => {
        if (closed || !packet || typeof packet !== "object") return;
        seen = Date.now();
        if (!host) {
          if ("status" in packet) setData(packet as Update);
          return;
        }
        const current = latest.current;
        if (
          "arm" in packet &&
          packet.arm === true &&
          editable(current) &&
          current.m.stage === "ready" &&
          current.m.s.readyToArm
        )
          current.m.arm();
        if ("preview" in packet) preview = packet.preview === true;
        if (
          preview &&
          "box" in packet &&
          editable(latest.current) &&
          (packet.box === null || validSearchBox(packet.box))
        )
          latest.current.apply(packet.box);
      });
      link.on("open", () => {
        clearTimeout(timeout);
        setConnected(true);
        seen = Date.now();
        const canvas = document.createElement("canvas");
        timer = window.setInterval(
          () => {
            if (Date.now() - seen > 4500) return fail();
            if (link.open && !link.dataChannel.bufferedAmount)
              link.send(
                host
                  ? snapshot(latest.current, canvas, preview)
                  : { alive: true },
              );
          },
          host ? 300 : 900,
        );
      });
    }
    import("peerjs")
      .then(({ Peer, util }) => {
        if (closed) return;
        const prefix = "openlaunch-";
        // Include TCP relay candidates for networks that block UDP.
        const iceServers = util.defaultConfig.iceServers.map((server) =>
          Array.isArray(server.urls)
            ? {
                ...server,
                urls: server.urls.flatMap((url) => [
                  url,
                  url + "?transport=tcp",
                ]),
              }
            : server,
        );
        peer = new Peer(prefix + (host ? session : id()), {
          config: { iceServers },
        });
        peer.on("error", fail);
        peer.on("open", () => {
          if (host) setMessage("Pairing code");
          else attach(peer!.connect(prefix + session, { reliable: true }));
        });
        peer.on("connection", (link) => (host ? attach(link) : link.close()));
      })
      .catch(fail);
    return () => {
      clearTimeout(timeout);
      cleanup();
    };
  }, [host, session]);
  const send = (box: NormalizedBox | null) => channel.current?.send({ box });
  return (
    <section className="mb-4">
      <div className="row">
        {!session ? (
          <>
            {!host && (
              <label>
                Recorder code
                <input
                  autoComplete="off"
                  maxLength={10}
                  value={code}
                  placeholder="10 characters"
                  onChange={(e) => setCode(e.target.value.trim().toLowerCase())}
                />
              </label>
            )}
            <button
              className={host ? "" : "primary"}
              disabled={!host && !/^[a-f0-9]{10}$/.test(code)}
              onClick={() => {
                setMessage("Connecting…");
                start(host ? id() : code);
              }}
            >
              {host ? "Pair companion" : "Connect"}
            </button>
          </>
        ) : (
          <>
            <strong role="status">
              {connected ? "Companion connected" : message}
              {!connected && host && message === "Pairing code" && (
                <code className="ml-3 text-xl tracking-widest">{session}</code>
              )}
            </strong>
            <button
              onClick={() => {
                start("");
                setMessage("");
                setConnected(false);
                setData(undefined);
                showSetup(false);
              }}
            >
              {connected ? "Disconnect" : "Cancel"}
            </button>
          </>
        )}
      </div>
      {!session && message && <p role="alert">{message}</p>}
      {!connected && (
        <p>
          {host
            ? "Open Companion on a second device. Only share the code with your viewer."
            : "Choose Quick Start → Pair companion on the recorder. Enter its code within two minutes."}{" "}
          Pairing uses PeerJS Cloud. Keep both screens open. The paired device
          can view results and the camera, change the search area and arm the
          monitor.
        </p>
      )}
      {!host && connected && (
        <>
          <div className="row my-4">
            {["Metrics", "Camera setup"].map((name, i) => (
              <button
                key={name}
                aria-pressed={setup === !!i}
                className={setup === !!i ? "primary" : ""}
                onClick={() => showSetup(!!i)}
              >
                {name}
              </button>
            ))}
          </div>
          <h2 role="status">{data?.status || "Waiting for recorder…"}</h2>
          {data?.canArm && (
            <button
              className="primary"
              onClick={() => channel.current?.send({ arm: true })}
            >
              Arm for swing
            </button>
          )}
          {data && !data.mounted && (
            <p>
              Set tripod position in recorder Settings for estimated metrics.
            </p>
          )}
          {setup ? (
            <>
              <p>
                Tap the ball or drag a search box. This enables hands-free
                arming.
              </p>
              {data?.image ? (
                <div className="preview max-w-2xl">
                  <img
                    className="w-full"
                    draggable={false}
                    src={data.image}
                    alt="Recorder camera"
                  />
                  <SearchRegion
                    editing={data.editable}
                    box={data.box}
                    onCommit={send}
                  />
                  {data.ball && (
                    <div
                      className="absolute rounded-full border-2 border-white pointer-events-none z-10"
                      style={{
                        left: data.ball[0] * 100 + "%",
                        top: data.ball[1] * 100 + "%",
                        width: data.ball[2] * 100 + "%",
                        aspectRatio: "1",
                        transform: "translate(-50%,-50%)",
                      }}
                    />
                  )}
                </div>
              ) : (
                <p>Waiting for live preview…</p>
              )}
              <div className="row mt-4">
                <button
                  disabled={!data?.editable}
                  onClick={() => send(DEFAULT_SEARCH_BOX)}
                >
                  Default box
                </button>
                <button disabled={!data?.editable} onClick={() => send(null)}>
                  Search full frame
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                {data?.shot
                  ? data.shot.club +
                    " · " +
                    new Date(data.shot.date).toLocaleTimeString() +
                    (data.shot.launch ? "" : " · Attempt skipped")
                  : "Waiting for the first shot"}
              </p>
              <Dashboard metric={metric} shot={data?.shot} />
              {data?.shot?.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
