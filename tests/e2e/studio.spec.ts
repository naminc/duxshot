import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

async function redraw(page: Page) {
  return page.getByTestId("composition").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
}

test("internal navigation keeps the document and opens a new studio project", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.getByRole("slider").fill("35");
  await page.evaluate(() => Object.assign(window, { navigationMarker: "same-document" }));
  const documents: string[] = [];
  page.on("request", (request) => { if (request.resourceType() === "document") documents.push(request.url()); });
  if (isMobile) {
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page.getByRole("menuitem", { name: "Templates", exact: true }).click();
  } else await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Templates", exact: true }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.getByRole("searchbox").fill("Daylight");
  await page.locator("article").filter({ hasText: "Daylight" }).getByRole("link", { name: "Use" }).click();
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Daylight");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project actions" }).click();
  await page.getByRole("menuitem", { name: "New project", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Untitled composition");
  expect(await page.evaluate(() => Reflect.get(window, "navigationMarker"))).toBe("same-document");
  expect(documents).toEqual([]);
});

async function screenshotFixture(page: Page) {
  const source = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 500; canvas.height = 270;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#241b3b"; ctx.fillRect(0, 0, 500, 270);
    ctx.fillStyle = "#eee7ff"; ctx.font = "22px sans-serif"; ctx.fillText("Quarterly notes · Chào bạn", 24, 42);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? "#5b4791" : "#8c6cea"; ctx.fillRect(27 + i * 66, 204 - i * 17, 39, 38 + i * 17); }
    return canvas.toDataURL().split(",")[1];
  });
  return Buffer.from(source, "base64");
}

test("landing comparison and localized static pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Make every");
  const slider = page.getByRole("slider", { name: "Drag to compare" });
  await expect(slider).toHaveValue("15");
  await slider.fill("72");
  await expect(slider).toHaveValue("72");
  await page.goto("/vi/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("đáng chia sẻ");
});

test("screenshot import, annotation, saving, and 2× export stay local", async ({ page, browserName, context, isMobile }) => {
  const requests: string[] = [];
  context.on("request", (request) => {
    const address = new URL(request.url());
    if (address.protocol.startsWith("http") && (address.hostname !== "127.0.0.1" || !["GET", "HEAD"].includes(request.method()) || request.postData())) requests.push(request.url());
  });
  await page.goto("/screenshot/?new=1");
  await expect(page.getByTestId("composition")).toBeVisible();
  const buffer = await screenshotFixture(page);
  await page.locator('input[type="file"][multiple]').setInputFiles({ name: "quarterly-notes.png", mimeType: "image/png", buffer });
  await expect(page.getByRole("status").filter({ hasText: "1 image imported" })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Layers", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "quarterly-notes.png", exact: true })).toBeVisible();
  if (isMobile) await page.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Canvas", exact: true }).click();
  const name = page.getByRole("textbox", { name: "Project name" });
  await name.fill(`Quarterly notes ${browserName}`); await name.press("Tab");
  await page.getByRole("button", { name: "Annotate", exact: true }).click();
  await page.getByRole("menuitem", { name: "Solid redaction" }).click();
  const workspace = (await page.getByTestId("workspace").boundingBox())!;
  await page.mouse.move(workspace.x + workspace.width * 0.4, workspace.y + workspace.height * 0.4);
  await page.mouse.down(); await page.mouse.move(workspace.x + workspace.width * 0.54, workspace.y + workspace.height * 0.48, { steps: 5 }); await page.mouse.up();
  if (isMobile) await page.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Layers" }).click();
  await expect(page.getByRole("button", { name: "Redact", exact: true })).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue(`Quarterly notes ${browserName}`);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("combobox", { name: "Scale" }).selectOption("2");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  const data = await readFile((await download.path())!);
  expect(data.readUInt32BE(16)).toBe(2400);
  expect(data.readUInt32BE(20)).toBe(1600);
  const opaqueRedactionPixels = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = "data:image/png;base64," + source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const values = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 0; i < values.length; i += 4) {
      if (values[i] === 22 && values[i + 1] === 19 && values[i + 2] === 27 && values[i + 3] === 255) count++;
    }
    return count;
  }, data.toString("base64"));
  expect(opaqueRedactionPixels).toBeGreaterThan(1000);
  expect(requests).toEqual([]);
});

test("code rendering and editable device templates", async ({ page, isMobile }) => {
  await page.goto("/code/?new=1");
  await expect(page.getByRole("textbox", { name: "Project name" })).toBeVisible();
  if (isMobile) await page.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Inspector" }).click();
  const source = page.getByRole("textbox", { name: "Source code" });
  await expect(source).toHaveValue(/useCanvas/);
  const before = await redraw(page);
  await source.fill('const greeting = "Chào bạn";\nconsole.log(greeting);');
  await expect.poll(() => redraw(page)).not.toBe(before);
  await page.goto("/templates/");
  await page.getByRole("searchbox", { name: "Search templates" }).fill("Daylight");
  const card = page.locator("article").filter({ hasText: "Daylight" });
  await card.getByRole("button", { name: "Favorite" }).click();
  await expect(card.getByRole("button", { name: "Favorite" })).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("link", { name: "Use" }).click();
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Daylight");
  if (isMobile) await page.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Layers" }).click();
  await expect(page.getByRole("button", { name: "Phone", exact: true })).toBeVisible();
});

test("canvas drag updates object geometry and undo restores it", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop pointer path is covered by desktop browsers.");
  await page.goto("/studio/?new=1");
  await page.getByRole("button", { name: "Sample screenshot" }).click();
  const x = page.getByRole("spinbutton", { name: "X", exact: true });
  const initial = await x.inputValue();
  const canvas = (await page.getByTestId("composition").boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width * 0.48, canvas.y + canvas.height * 0.4);
  await page.mouse.down(); await page.mouse.move(canvas.x + canvas.width * 0.57, canvas.y + canvas.height * 0.46, { steps: 7 }); await page.mouse.up();
  await expect(x).not.toHaveValue(initial);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(x).toHaveValue(initial);
});

test("previously loaded editor opens offline", async ({ page, context, browserName, isMobile }) => {
  test.skip(browserName !== "chromium" || isMobile, "Automated offline coverage uses Chromium.");
  await page.goto("/studio/");
  await expect(page.getByTestId("composition")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("composition")).toBeVisible();
  await expect(page.getByRole("button", { name: "Export", exact: true })).toBeEnabled();
});

test("custom 4K PNG and portable project file reopen", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Custom 4K and portability coverage use Chromium.");
  await page.goto("/browser-mockup/?new=1");
  await expect(page.getByTestId("composition")).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Project file", exact: true }).click();
  const saved = await backup;
  const file = await readFile((await saved.path())!);
  expect(JSON.parse(String(file)).layers[0].type).toBe("browser");
  await page.getByRole("combobox", { name: "Scale" }).selectOption("custom");
  await page.getByRole("spinbutton", { name: "Output width" }).fill("3840");
  await page.getByRole("spinbutton", { name: "Output height" }).fill("2160");
  const output = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const data = await readFile((await (await output).path())!);
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([3840, 2160]);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("combobox", { name: "Scale" }).selectOption("1");
  await page.getByText("Batch export (ZIP)", { exact: true }).click();
  await page.getByRole("checkbox", { name: "PNG", exact: true }).check();
  await page.getByRole("checkbox", { name: "JPEG", exact: true }).check();
  const zip = page.waitForEvent("download");
  await page.getByRole("button", { name: "ZIP", exact: true }).click();
  const entries = unzipSync(await readFile((await (await zip).path())!));
  expect(Object.keys(entries).map((name) => name.split(".").at(-1)).sort()).toEqual(["jpg", "png"]);
  await page.goto("/projects/");
  await expect(page.locator(".project-card")).toHaveCount(1);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  await (await chooser).setFiles({ name: "portable.duxshot", mimeType: "application/json", buffer: file });
  await expect(page.locator(".project-card")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".project-card")).toHaveCount(2);
});

test("two-finger gesture zooms the mobile canvas", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch testing uses the mobile WebKit project.");
  await page.goto("/studio/?new=1");
  const workspace = page.getByTestId("workspace");
  await expect(page.getByTestId("composition")).toBeVisible();
  await workspace.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const emit = (type: string, positions: number[]) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, "touches", { value: positions.map((x, index) => ({
        identifier: index, target: element, clientX: box.left + x, clientY: box.top + box.height / 2,
      })) });
      element.dispatchEvent(event);
    };
    emit("touchstart", [125, 200]);
    emit("touchmove", [85, 240]);
    emit("touchend", []);
  });
  await expect(page.getByRole("button", { name: "Zoom level" })).toHaveText(/%/);
});
