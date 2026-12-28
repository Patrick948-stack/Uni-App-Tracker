import { test, expect } from "@playwright/test";
import { seedApp, login } from "./helpers";

test("only edits count as work and restoring an essay keeps the newer draft", async ({ page }) => {
  await seedApp(page);
  const link = (name: string) => page.getByRole("link", { name, exact: true }).click();
  await link("History");
  await expect(page.getByText("0 active days this month")).toBeVisible();
  await link("Essays");
  await page.locator("#richEditor").fill("Latest paragraph");
  await page.getByRole("button", { name: "Sign out" }).click();
  await login(page);
  await link("Version history");
  await expect(page.getByText("1 active day this month")).toBeVisible();
  await page.getByRole("button", { name: /work recorded/ }).click();
  await page.locator("summary").first().click();
  await expect(page.getByText("Latest paragraph")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Restore previous version").first().click();
  await link("Essays");
  await expect(page.locator("#richEditor")).toContainText("excited");
  await link("History");
  await page.locator("summary").first().click();
  await expect(page.locator("details").first()).toContainText("Latest paragraph");
  await page.setViewportSize({ width: 360, height: 780 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
