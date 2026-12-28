import { Page, expect } from "@playwright/test";
export const pass = "test-only-sample-passphrase";

export async function login(page: Page, name = "student", create = false, password = pass) {
  if (create) {
    await page.getByRole("button", { name: "Sign up" }).click();
    await page.locator("#confirm").fill(password);
  }
  await page.locator("#name").fill(name+"@example.test");
  await page.locator("#password").fill(password);
  await page.locator("button[type=submit]").click();
}

export async function seedApp(page: Page, name = "student") {
  await page.goto("/");
  await login(page, name, true);
  await page.getByRole("button", { name: /skip/i }).click();
  await expect(page.getByRole("heading", { name: "Next deadlines" })).toBeVisible();
}
