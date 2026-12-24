import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1280, height: 860 }, colorScheme: "light" });

for (const [route, snapshot] of [["screenshot", "screenshot"], ["code", "code"], ["mockup", "phone"]] as const) {
  test(`composition regression · ${snapshot}`, async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || isMobile, "Desktop Chromium supplies the reference images.");
    await page.goto(`/${route}/?new=1`);
    const composition = page.getByTestId("composition");
    await expect(composition).toBeVisible();
    await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
    if (route === "code") {
      await expect.poll(() => composition.evaluate((element: HTMLCanvasElement) => {
        const context = element.getContext("2d")!;
        const pixels = context.getImageData(0, 0, element.width, element.height).data;
        // Dracula's pink tokens distinguish the highlighted snippet from its first plaintext frame.
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 235 && pixels[i + 1] > 70 && pixels[i + 1] < 142 && pixels[i + 2] > 159) return true;
        }
        return false;
      })).toBe(true);
    }
    await expect(composition).toHaveScreenshot(`${snapshot}.png`, { animations: "disabled", threshold: 0.24, maxDiffPixelRatio: 0.025 });
  });
}
