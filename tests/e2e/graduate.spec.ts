import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("two graduate programs at one university retain separate work through backup transfer", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await login(page, "graduate", true);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const link = (name: string) => page.getByRole("link", { name, exact: true }).click();
  async function program(degree: string, field: string, date: string) {
    await page.getByLabel("University name").fill("Lake College");
    await page.getByRole("combobox", { name: "Application type", exact: true }).selectOption("graduate");
    await page.getByRole("combobox", { name: "Degree", exact: true }).selectOption(degree);
    await page.getByLabel("Program name").fill(field);
    await page.getByLabel("Entry term").fill("Fall 2028");
    await page.getByLabel("Deadline", { exact: true }).fill(date);
  }
  await program("PhD", "Physics", "2027-12-01");
  await button("Add University").click();
  await button("+ Add").click();
  await program("MS", "Statistics", "2028-01-01");
  await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click();
  const phd = "Lake College · PhD Physics · Fall 2028";
  const ms = "Lake College · MS Statistics · Fall 2028";
  await page.getByRole("button", { name: /PhD Physics/ }).click();
  await page.getByLabel("Funding deadline").fill("2027-11-01");
  await page.getByLabel("Faculty or lab contacts").fill("Professor Martin");
  await link("Guided Research");
  await page.getByLabel("Select a school for guided research").selectOption({ label: phd });
  await expect(page.getByText("Identify potential supervisors")).toBeVisible();
  await link("Tracking");
  await page.getByLabel("Select school").selectOption({ label: phd });
  await expect(page.getByText("Review statement of purpose")).toBeVisible();
  await link("Essays");
  await expect(page.getByRole("heading", { name: "Essay list" })).toBeVisible();
  await page.getByLabel("Select school").selectOption({ label: phd });
  await button("+ Add").click();
  await page.getByLabel("Essay starter").selectOption({ label: "Statement of purpose" });
  await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click();
  await page.locator("#richEditor").fill("Physics thesis");
  await page.getByLabel("Select school").selectOption({ label: ms });
  await expect(page.locator("#richEditor")).toHaveCount(0);
  await link("Planner");
  const select = page.getByLabel("Planner school");
  await select.selectOption({ label: phd });
  await expect(page.getByText("Dated items (2)")).toBeVisible();
  await button("Letters & interviews").click();
  await page.getByLabel("Recommender").fill("Prof. Lin");
  await button("Add").click();
  await expect(page.getByLabel("Letter due")).toHaveValue("2027-12-01");
  await select.selectOption({ label: ms });
  await expect(page.getByText("Prof. Lin")).toHaveCount(0);
  await button("Compare costs").click();
  await page.getByLabel("Annual stipend").fill("20000");
  await button("Sign out").click();
  await login(page, "graduate");
  await page.getByLabel("Planner school").selectOption({ label: phd });
  await expect(page.getByText("Dated items (3)")).toBeVisible();
  await link("Backup");
  const file = page.waitForEvent("download");
  await button("Download encrypted backup").click();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button",{name:"Restore backup"}).click();
  await other.locator("input[type=file]").setInputFiles(await (await file).path());
  await login(other, "graduate-copy");
  await other.getByRole("link", { name: "Essays" }).click();
  await expect(other.locator("#richEditor")).toHaveText("Physics thesis");
  await other.getByRole("link", { name: "Planner" }).click();
  await other.getByLabel("Planner school").selectOption({ label: ms });
  await expect(other.getByText("Dated items (1)")).toBeVisible();
  await other.getByText("Compare costs").click();
  await expect(other.getByLabel("Annual stipend")).toHaveValue("20000");
});
