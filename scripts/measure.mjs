import { chromium, devices } from "@playwright/test";

const origin = process.env.DUXSHOT_PERF_ORIGIN ?? "http://127.0.0.1:4173";
const browser = await chromium.launch();
const median = (samples) => [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)];
try {
  for (const profile of [
    { name: "desktop", device: devices["Desktop Chrome"], cpu: 1 },
    { name: "mobile viewport, 4× CPU throttle", device: devices["Pixel 7"], cpu: 4 },
  ]) {
    const runs = [];
    for (let index = 0; index < 3; index++) {
      const context = await browser.newContext({ ...profile.device, serviceWorkers: "block" });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
      await page.addInitScript(() => {
        window.duxshotPerformance = { lcp: 0, shifts: 0 };
        new PerformanceObserver((list) => {
          window.duxshotPerformance.lcp = list.getEntries().at(-1)?.startTime ?? 0;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.duxshotPerformance.shifts += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(origin + "/", { waitUntil: "networkidle" });
      const landing = await page.evaluate(() => {
        const resources = performance.getEntriesByType("resource");
        return {
          lcp: Math.round(window.duxshotPerformance.lcp),
          shifts: window.duxshotPerformance.shifts,
          kib: Math.round(resources.reduce((bytes, entry) => bytes + entry.transferSize, 0) / 1024),
        };
      });
      await page.goto(origin + "/studio/?new=1", { waitUntil: "domcontentloaded" });
      await page.getByTestId("composition").waitFor();
      const studio = Math.round(await page.evaluate(() => performance.now()));
      runs.push({ ...landing, studio });
      await context.close();
    }
    console.log(JSON.stringify({
      profile: profile.name,
      landingLcpMs: median(runs.map(({ lcp }) => lcp)),
      landingLayoutShiftSum: median(runs.map(({ shifts }) => shifts)),
      landingResourceTransferKiB: median(runs.map(({ kib }) => kib)),
      editorCanvasVisibleMs: median(runs.map(({ studio }) => studio)),
    }));
  }
} finally { await browser.close(); }
