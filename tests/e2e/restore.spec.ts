import { expect, test } from "@playwright/test";
import { seedApp, login, pass } from "./helpers";

test("validate, cancel, sanitize and restore a backup", async ({ page }) => {
  await seedApp(page);
  await page.getByRole("link", { name: "Backup" }).click();
  const upload = (json: unknown) =>
    page.locator("input[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(json)),
    });
  await upload({});
  await expect(page.getByText(/Import failed/)).toBeVisible();
  const copy = {
    meta: { version: 2, createdAt: "", theme: "light", focusSchoolId: null, autoSnapshot: false },
    universities: [],
    tasks: [],
    storyVault: [],
    reusableBlocks: [],
    snapshots: [],
    dailySnapshots: [],
    essays: [
      {
        id: "new",
        universityId: "",
        title: "Restored draft",
        prompt: "",
        wordLimit: 0,
        status: "Draft",
        lastEdited: "",
        bodyHtml: '<b style="display:none">Hello</b><img src="x">',
      },
    ],
  };
  page.once("dialog", (d) => d.dismiss());
  await Promise.all([page.waitForEvent("dialog"), upload(copy)]);
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText("Example University").first()).toBeVisible();
  await page.getByRole("link", { name: "Backup" }).click();
  page.once("dialog", (d) => d.accept());
  await upload(copy);
  await expect(page.getByText("Import complete.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await login(page);
  await page.getByRole("link", { name: "Essays" }).click();
  await expect(page.locator("#richEditor")).toHaveJSProperty("innerHTML", "<b>Hello</b>");
});

test("independent encrypted drafts survive lock and backup transfer", async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([seedApp(page), seedApp(other, "second")]);
  for (const tab of [page, other]) {
    await tab.getByRole("link", { name: "Essays" }).click();
    await tab.locator("#richEditor").fill(tab === page ? "Private hedgehog" : "Other otter");
  }
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.locator("#password")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/hedgehog|otter/);
  await login(page, "student", false, "incorrect-password");
  await expect(page.getByRole("alert")).toBeVisible();
  await login(page);
  await expect(page.locator("#richEditor")).toHaveText("Private hedgehog");
  await expect(other.locator("#richEditor")).toHaveText("Other otter");
  await page.getByRole("link", { name: "Backup" }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Download encrypted backup").click();
  const file = await (await download).path();
  const third = await context.newPage();
  await third.goto("/");
  await login(third);
  await expect(third.getByRole("alert")).toContainText("another tab");
  await third.getByRole("button", { name: "Restore backup" }).click();
  await third.locator("input[type=file]").setInputFiles(file);
  await login(third, "copy", false, pass);
  await third.getByRole("link", { name: "Essays" }).click();
  await expect(third.locator("#richEditor")).toHaveText("Private hedgehog");
});

test("daily copy restores prior work, even after a fast change", async ({ page }) => {
  await seedApp(page);
  const link = (name: string) => page.getByRole("link", { name });
  await link("Backup").click();
  await page.getByText("Daily auto-snapshot", { exact: true }).click();
  await link("Essays").click();
  await page.locator("#richEditor").fill("Unwanted changes");
  await link("Backup").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Restore copy").click();
  await expect(page.getByText("Recovery copy restored.")).toBeVisible();
  await link("Essays").click();
  await expect(page.locator("#richEditor")).toContainText("excited");
});

test("storage failure shows a retry and permits an emergency encrypted download", async ({ page }) => {
  await seedApp(page);
  await page.getByRole("link", { name: "Essays" }).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = original;
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await page.locator("#richEditor").fill("Last revision");
  await expect(page.getByRole("alert")).toContainText("unsaved");
  const download = page.waitForEvent("download");
  await page.getByRole("alert").getByText("Download encrypted backup").click();
  expect((await download).suggestedFilename()).toMatch(/quill/);
  await page.getByText("Retry save").click();
  await expect(page.getByText("Changes unsaved.", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await login(page);
  await expect(page.locator("#richEditor")).toHaveText("Last revision");
});

test("locks an inactive workspace", async ({ page }) => {
  await page.clock.install();
  await seedApp(page);
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.clock.fastForward(16 * 60000);
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.getByText("Example University")).toHaveCount(0);
});

test("old device data is protected only after a successful migration", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "uah:v2",
      JSON.stringify({
        state: {
          meta: { version: 2, createdAt: "", theme: "light", focusSchoolId: null, autoSnapshot: false },
          universities: [],
          tasks: [
            {
              id: "t",
              universityId: "",
              title: "Original task",
              dueDate: "",
              priority: "normal",
              status: "todo",
              notes: "",
            },
          ],
          essays: [],
          storyVault: [],
          reusableBlocks: [],
          snapshots: [],
          dailySnapshots: [],
        },
      }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Protect previous local data" }).click();
  await page.locator("#confirm").fill(pass);
  await login(page);
  await expect(page.getByText("Original task")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("uah:v2"))).toBeNull();
  await page.reload();
  await login(page);
  await expect(page.getByText("Original task")).toBeVisible();
});

test("an independent recovery file opens without the account password", async ({ page }) => {
  await seedApp(page);
  await page.getByRole("link", { name: "Essays" }).click();
  await page.locator("#richEditor").fill("My offline draft");
  await page.getByRole("link", { name: "Backup" }).click();
  await page.getByText("Create recovery backup").click();
  const modal = page.getByRole("dialog");
  const code = await modal.locator("code").innerText();
  const download = page.waitForEvent("download");
  await modal.getByText("Download recovery file").click();
  const file = await (await download).path();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByText("Forgot password?").click();
  await page.getByText("Use recovery file").click();
  await page.locator("input[type=file]").setInputFiles(file);
  await login(page, "copy", false, pass);
  await expect(page.getByRole("alert")).toBeVisible();
  await login(page, "copy", false, code);
  await page.getByRole("link", { name: "Essays" }).click();
  await expect(page.locator("#richEditor")).toHaveText("My offline draft");
});
