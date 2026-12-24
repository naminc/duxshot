import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const host = process.env.DUXSHOT_ARTWORK_ORIGIN ?? "http://localhost:3000";
const browser = await chromium.launch(process.env.DUXSHOT_CHROMIUM_PATH ? { executablePath: process.env.DUXSHOT_CHROMIUM_PATH } : {});
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error));
  const response = await page.goto(`${host}/docs/?render-previews=1`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  if (!response?.ok()) throw new Error(`Artwork page returned ${response?.status()}: ${await page.locator("body").innerText()}`);
  try { await page.waitForFunction(() => "duxshotArtwork" in window, undefined, { timeout: 25_000 }); }
  catch (error) { throw new Error(`Artwork generator did not start at ${page.url()}: ${(await page.locator("body").innerText()).slice(0, 900)}`, { cause: error }); }
  const names = await page.evaluate(() => window.duxshotArtwork.names);
  await mkdir("public/media", { recursive: true });
  for (const name of names) {
    const result = await page.evaluate((id) => window.duxshotArtwork.render(id), name);
    const [, encoded] = result.split(",", 2);
    const path = name.startsWith("icon-") ? `public/icons/${name}.png` : `public/media/${name}.${name === "duxshot-og" ? "png" : "webp"}`;
    await writeFile(path, Buffer.from(encoded, "base64"));
    console.log(path);
  }
} finally { await browser.close(); }
