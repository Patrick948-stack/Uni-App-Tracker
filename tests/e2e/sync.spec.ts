import { test, expect } from "@playwright/test";
import { login, pass } from "./helpers";
test("encrypted handoff between independent browsers and stale edit recovery", async ({
  browser,
  page,
  baseURL,
}) => {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const origin = "https://quill-test.vercel.app";
  let record: unknown,
    version = 0,
    proof = "",
    offline = false;
  const requests: string[] = [];
  for (const tab of [page, phone]) {
    await tab.route(origin + "/**", async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (path !== "/api/sync") return route.fulfill({ response: await tab.request.get(baseURL + path) });
      if (req.method() === "GET") return route.fulfill({ json: { sync: true, recovery: false } });
      if (offline) return route.abort();
      requests.push(req.postData()!);
      const body = req.postDataJSON(),
        auth = req.headers().authorization;
      if (body.action === "save") {
        if (body.version !== version) return route.fulfill({ status: 409, json: {} });
        record = body.record;
        return route.fulfill({ json: { version: ++version } });
      }
      if (body.action === "signup") {
        proof = auth;
        record = body.record;
        version++;
      }
      if (body.action === "signin" && auth !== proof) return route.fulfill({ status: 401, json: {} });
      return route.fulfill({
        json: { record, version, token: "session", current: body.version === version },
      });
    });
    await tab.goto(origin);
  }
  const essays = async (tab: typeof page) => tab.getByRole("link", { name: "Essays", exact: true }).click();
  const synced = async (tab: typeof page) =>
    expect(tab.getByText("Synced", { exact: true }).last()).toBeVisible();
  await login(page, "student", true);
  await page.getByRole("button", { name: /skip/i }).click();
  await essays(page);
  await page.locator("#richEditor").fill("Laptop draft");
  await synced(page);
  await login(phone, "student", false, "wrong-password");
  await expect(phone.getByRole("alert")).toContainText("Check your email");
  await login(phone);
  await essays(phone);
  await expect(phone.locator("#richEditor")).toHaveText("Laptop draft");
  offline = true;
  await phone.locator("#richEditor").fill("Mobile edit");
  await expect(phone.getByRole("alert")).toContainText("Sync paused");
  offline = false;
  await phone.getByText("Retry sync").click();
  await synced(phone);
  await page.locator("#richEditor").fill("Concurrent draft");
  await expect(page.getByRole("alert")).toContainText("Another device");
  await page.getByRole("button", { name: "Sign out" }).click();
  let copy = "";
  page.once("dialog", async (d) => {
    copy = d.message().match(/recovery-[a-z0-9-]+/)![0];
    await d.accept();
  });
  await login(page);
  await expect(page.locator("#richEditor")).toHaveText("Mobile edit");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.locator("#name").fill(copy);
  await page.locator("#password").fill(pass);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("#richEditor")).toHaveText("Concurrent draft");
  expect(requests.join("")).not.toMatch(
    /Laptop draft|Mobile edit|Concurrent draft|student@|test-only-sample/,
  );
  await phone.close();
});
