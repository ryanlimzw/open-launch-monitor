import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4180, strictPort: true },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const [host, viewer] = await Promise.all([
  browser.newPage(),
  browser.newPage({ viewport: { width: 390, height: 844 } }),
]);
try {
  for (const p of [host, viewer]) {
    p.setDefaultTimeout(10000);
    p.on("pageerror", console.error);
    if (process.env.PEER_TEST_PORT)
      await p.addInitScript((port) => {
        const WS = WebSocket;
        window.WebSocket = class extends WS {
          constructor(url) {
            super(
              url.replace(
                /^wss?:\/\/0.peerjs.com(:443)?/,
                "ws://127.0.0.1:" + port,
              ),
            );
          }
        };
        const RTC = RTCPeerConnection;
        window.RTCPeerConnection = class extends RTC {
          constructor() {
            super({
              iceTransportPolicy: "relay",
              iceServers: [
                {
                  urls: "turn:127.0.0.1:3478?transport=tcp",
                  username: "test",
                  credential: "test",
                },
              ],
            });
          }
        };
      }, process.env.PEER_TEST_PORT);
    await p.goto("http://127.0.0.1:4180");
  }
  await host.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const cv = document.createElement("canvas");
      cv.width = 640;
      cv.height = 360;
      const ctx = cv.getContext("2d");
      setInterval(() => {
        ctx.fillStyle = "#23583a";
        ctx.fillRect(0, 0, 640, 360);
        ctx.beginPath();
        const n = window.hit ? Math.min(16, ++window.hit) : 0;
        ctx.arc(260 + 36 * n, 220 - 10 * n, 14, 0, Math.PI * 2);
        ctx.fillStyle = "white";
        ctx.fill();
      }, 33);
      return cv.captureStream(30);
    };
  });
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  await click(host, "Settings");
  await host.getByLabel("Tripod view").selectOption("level");
  await click(host, "Apply tripod position");
  await click(host, "Monitor");
  await click(host, "Quick Start");
  await host
    .locator(".signals strong")
    .filter({ hasText: "Ready to hit" })
    .waitFor();
  console.log("armed");
  await click(host, "Pair companion");
  const code = await host.locator("code").innerText();
  await click(viewer, "Companion");
  await viewer.getByLabel("Recorder code").fill(code);
  await click(viewer, "Connect");
  await viewer.getByText("Armed · Ready to hit").waitFor();
  await click(viewer, "Camera setup");
  const area = viewer.locator(".search-region");
  const b = await area.boundingBox();
  await viewer.mouse.click(
    b.x + (b.width * 260) / 640,
    b.y + (b.height * 220) / 360,
  );
  await host.waitForFunction(
    () => document.querySelector(".search-region-box")?.style.width === "22%",
  );
  await viewer.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.4);
  await viewer.mouse.down();
  await viewer.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.8);
  await viewer.mouse.up();
  await host.waitForFunction(
    () =>
      Math.abs(
        parseFloat(document.querySelector(".search-region-box")?.style.width) -
          50,
      ) < 2,
  );
  await click(viewer, "Metrics");
  await viewer.getByText("Armed · Ready to hit").waitFor();
  assert.equal(await viewer.locator(".tile").count(), 9);
  await host.evaluate(() => (window.hit = 1));
  await viewer
    .getByText(/Driver ·/)
    .first()
    .waitFor();
  console.log(await viewer.locator(".tiles").innerText());
  await viewer.locator(".featured b:not(.empty)").waitFor();
  await host.evaluate(() => (window.hit = 0));
  await viewer.getByText("Armed · Ready to hit").waitFor();
  await click(viewer, "Disconnect");
  await host.getByText("Pair companion", { exact: true }).waitFor();
  console.log("companion passed");
} catch (e) {
  console.error(
    (await host.locator("body").innerText()).slice(0, 850),
    (await viewer.locator("body").innerText()).slice(0, 600),
  );
  throw e;
} finally {
  await browser.close();
  server.httpServer.close();
}
