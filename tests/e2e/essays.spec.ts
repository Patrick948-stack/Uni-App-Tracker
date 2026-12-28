import { expect, test } from "@playwright/test";
import { seedApp } from "./helpers";

test("can create an essay for a selected school", async ({ page }) => {
  await seedApp(page);

  await page.getByRole("link", { name: /essays/i }).click();
  await page.getByLabel(/select school/i).selectOption({ index: 1 });
  await page.getByRole("button", { name: "+ Add" }).click();

  await page.getByRole("dialog").getByLabel(/title/i).fill("Why this college?");
  await page.getByRole("dialog").getByRole("button", { name: "Add" }).last().click();

  await expect(page.getByText("Essay added.")).toBeVisible();
  await expect(page.getByRole("button", { name: /why this college/i }).first()).toBeVisible();
});

test("switching essays immediately keeps each draft and prints only the active essay", async ({ page }) => {
  await seedApp(page);
  await page.getByRole("link", { name: "Essays" }).click();
  const editor = page.locator("#richEditor");
  await editor.fill("First essay stays here");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Essay starter").selectOption({ label: "Transfer goals" });
  await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator("#essayPrompt")).toHaveValue(/current school/);
  await editor.pressSequentially("Space for another story");
  await page.getByRole("button", { name: /Why this college/ }).click();
  await expect(editor).toHaveText("First essay stays here");
  await page.getByRole("button", { name: /Transfer goals/ }).click();
  await expect(editor).toHaveText("Space for another story");
  await editor.evaluate((node) => {
    const data = new DataTransfer();
    data.setData("text/html", '<strong style="display:none">Test</strong><img src="x">');
    node.focus();
    node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(editor.locator("strong")).toHaveText("Test");
  await expect(editor.locator("img,[style]")).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#root")).toBeHidden();
  await expect(page.locator("#print-essay")).toContainText("Space for another story");
  expect((await page.pdf()).length).toBeGreaterThan(1000);
});
