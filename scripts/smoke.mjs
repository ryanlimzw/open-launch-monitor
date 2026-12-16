import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4198, strictPort: true },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:4198/");
  await p.screenshot({ path: "/tmp/open-mobile.png", fullPage: true });
  await p.setViewportSize({ width: 1320, height: 860 });
  await p.screenshot({ path: "/tmp/open-desktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Try demo");
  await click("Check readiness");
  await click("Arm launch monitor");
  await p.getByText("Accept shot").waitFor();
  console.log(await p.locator("body").innerText());
  assert.ok(!(await p.locator(".featured b").innerText()).includes("—"));
  await click("Correct trajectory");
  await click("Finish correction");
  await click("Accept shot");
  await click("History");
  await p.getByLabel("Include demo shots").check();
  await p.locator(".shot").click();
  for (const f of ["CSV", "JSON"]) {
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("Export " + f),
    ]);
    assert.ok(await file.path());
  }
  p.on("dialog", (d) => d.accept());
  await click("Delete all local data");
  await p.waitForTimeout(500);
  await click("History");
  assert.equal(await p.locator(".shot").count(), 0);
  await click("Home");
  await click("Manual setup");
  await click("Next");
  await click("Done");
  await click("Calibrate camera");
  await p.waitForTimeout(400);
  assert.ok(await p.locator("video").evaluate((v) => v.videoWidth > 0));
  await click("Home");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await click("Try demo");
  await click("Check readiness");
  await click("Arm launch monitor");
  await p.getByText("Accept shot").waitFor();
  assert.deepEqual(errors, []);
  console.log("Smoke passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
