import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { seedApp, login } from "./helpers";

async function download(page: Page, name: string) {
  const event = page.waitForEvent("download");
  await page.getByText(name, { exact: true }).click();
  return readFile(await (await event).path(), "utf8");
}

test("plan requests, compare offers and export filtered dates", async ({ page }) => {
  await seedApp(page);
  await page.getByRole("link", { name: "Planner" }).focus();
  await page.keyboard.press("Enter");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Letters & interviews").click();
  await expect(page.getByText(/Select a school above/)).toBeVisible();
  await page.getByLabel("Planner school").selectOption({ index: 1 });
  await page.getByLabel("Recommender").fill("Dr. Lee, Kim");
  await button("Add").click();
  await page.getByLabel("Follow up").fill("2020-01-01");
  await page.getByLabel("Interview date").fill("2020-02-01");
  await page.getByLabel("Expected decision").fill("2020-03-01");
  await page.getByLabel("Preparation notes").fill("private");
  await button("Agenda").click();
  await page.getByLabel("Deadline range").selectOption("late");
  await expect(page.getByText("Dated items (3)")).toBeVisible();
  const calendar = await download(page, "Calendar (.ics)");
  expect(calendar).toContain("DTSTART;VALUE=DATE:20200101");
  expect(calendar).toContain("Lee\\, Kim");
  expect(calendar).not.toMatch(/private|North Valley/);
  await button("Letters & interviews").click();
  await page.getByLabel(/Response from/).selectOption("Submitted");
  await button("Compare costs").click();
  await page.getByLabel("Annual cost").fill("34500");
  await expect(page.getByText("Enter both amounts")).toBeVisible();
  await page.getByLabel("Grants and scholarships").fill("12000");
  await expect(page.getByText("$22,500.00")).toBeVisible();
  await page.getByText("Spreadsheet exports").click();
  expect(await download(page, "Schools CSV")).toContain('"22500"');
  expect(await download(page, "Tasks CSV")).not.toContain("Find prompt");
  await button("Sign out").click();
  await login(page);
  await expect(page.getByText("Dated items (5)")).toBeVisible();
  await button("Done").click();
  await expect(page.getByText("Dated items (4)")).toBeVisible();
  await page.getByLabel("Search", { exact: true }).fill("decision");
  await expect(page.getByText("Dated items (1)")).toBeVisible();
  await button("Example University").click();
  await expect(page).toHaveURL(/universities/);
  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.getByText("Task completion history").click();
  await expect(page.getByText("1 of 2 done", { exact: true })).toBeVisible();
});

test("phone navigation and dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedApp(page);
  await page.getByLabel("Toggle light/night mode").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("More navigation options").click();
  await page.getByRole("link", { name: "Planner" }).click();
  await expect(page.getByText("Dated items (3)")).toBeVisible();
  for (const name of ["Compare costs", "Letters & interviews", "Agenda"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
