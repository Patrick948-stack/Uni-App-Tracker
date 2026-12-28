import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { seedApp } from "./helpers";

test("major screens meet automated WCAG A and AA checks", async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  const scan = async (screen: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const issue of violations)
      errors.push(
        screen + " " + issue.id + " " + issue.nodes[0].target.join(" ") + " " + issue.nodes[0].failureSummary,
      );
  };
  await page.goto("/");
  await page.getByLabel("Email address").waitFor();
  await scan("Unlock");
  await seedApp(page);
  for (const name of [
    "Dashboard",
    "Universities",
    "Guided Research",
    "Tasks",
    "Essays",
    "Tracking", "History",
    "Planner",
    "Backup",
  ]) {
    await page.getByRole("link", { name, exact: true }).click();
    await page.locator("main h1").waitFor();
    await scan(name);
  }
  await page.getByLabel("Toggle light/night mode").click();
  await page.getByRole("link", { name: "Planner" }).click();
  await page.getByText("Dated items (3)").waitFor();
  await scan("Dark planner");
  expect(errors).toEqual([]);
});

test("use the planner with keyboard controls", async ({ page }) => {
  await seedApp(page);
  const press = (key: string) => page.keyboard.press(key);
  await page.getByRole("link", { name: "Planner" }).focus();
  await press("Enter");
  const school = page.getByLabel("Planner school");
  await school.focus();
  await press("e");
  await expect(school).not.toHaveValue("");
  await press("Tab");
  await press("Tab");
  await expect(page.getByRole("button", { name: "Letters & interviews" })).toBeFocused();
  await press("Space");
  await press("Tab");
  await press("Tab");
  await expect(page.getByLabel("Recommender")).toBeFocused();
  await page.keyboard.type("Dr. Finch");
  await press("Enter");
  await expect(page.getByLabel("Response from Dr. Finch")).toBeVisible();
  await press("Shift+Tab");
  await press("Enter");
  await expect(page.getByLabel("Annual cost")).toBeVisible();
});
