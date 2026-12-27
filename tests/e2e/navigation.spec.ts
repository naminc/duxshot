import { expect, test } from "@playwright/test";

test("mobile menu supports dismissal, keyboard selection, and contained layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Open navigation menu" });
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();
  const box = await trigger.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menu = page.getByRole("menu");
  await expect(menu).toHaveAttribute("id", (await trigger.getAttribute("aria-controls"))!);
  const menuBox = (await menu.boundingBox())!;
  expect(menuBox.x).toBeGreaterThanOrEqual(0);
  expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(390);
  expect(menuBox.y).toBeGreaterThanOrEqual((await page.locator(".site-header").boundingBox())!.height);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator(".hero-promises").click();
  await expect(menu).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Studio", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Templates", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/templates\/$/);
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Chuyển sang tiếng Việt" }).click();
  await expect(page.getByRole("button", { name: "Mở menu điều hướng" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 860 });
  await expect(page.getByRole("button", { name: "Mở menu điều hướng" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Điều hướng chính" })).toBeVisible();
});

test("language toggles directly and preserves query and hash", async ({ page }) => {
  await page.goto("/templates/?category=code&tag=a%20b#examples");
  const toggle = page.getByRole("button", { name: "Chuyển sang tiếng Việt" });
  await expect(toggle).toHaveText("EN");
  await toggle.click();
  await expect(page).toHaveURL("/vi/templates/?category=code&tag=a%20b#examples");
  const english = page.getByRole("button", { name: "Switch to English" });
  await expect(english).toHaveText("VI");
  await english.click();
  await expect(page).toHaveURL("/templates/?category=code&tag=a%20b#examples");
  await expect(toggle).toHaveText("EN");
});

test("studio language toggle keeps the saved project and active hash", async ({ page }) => {
  await page.goto("/studio/?template=daylight#canvas");
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Daylight");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  const original = new URL(page.url());
  await page.getByRole("button", { name: "Chuyển sang tiếng Việt" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("textbox", { name: "Tên dự án" })).toHaveValue("Daylight");
  await expect(page.getByRole("button", { name: "Switch to English" })).toHaveText("VI");
  expect(new URL(page.url()).search).toBe(original.search);
  expect(new URL(page.url()).hash).toBe("#canvas");
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Daylight");
  expect(new URL(page.url()).pathname).toBe("/studio/");
  expect(new URL(page.url()).search).toBe(original.search);
});
