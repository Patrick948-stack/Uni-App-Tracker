// After npm run build, run node scripts/benchmark.mjs
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const server = await preview({ preview: { host: "127.0.0.1", port: 4297, strictPort: true } });
const browser = await chromium.launch();
const home = "http://127.0.0.1:4297/";
const errors = [];
const stamp = () => Math.round(performance.now());
const password = "synthetic-benchmark-only";
async function login(page, create = false) {
  if (create) {
    await page.getByText("Sign up").last().click();
    await page.locator("#confirm").fill(password);
  }
  await page.locator("#name").fill("test@example.test");
  await page.locator("#password").fill(password);
  await page.locator("button[type=submit]").click();
  if (create) await page.getByText(/Skip/).click();
  await page.getByText("Next deadlines").waitFor();
}
try {
  const setup = await browser.newPage();
  await setup.goto(home);
  await login(setup, true);
  await setup.getByText("Saved", { exact: true }).waitFor();
  const storageState = await setup.context().storageState();
  await setup.close();
  const visits = [];
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({ storageState });
    page.on("pageerror", (e) => errors.push(e.message));
    const start = stamp();
    await page.goto(home);
    await login(page);
    visits.push(stamp() - start);
    if (i < 4) {
      await page.close();
      continue;
    }
    const js = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((r) => new URL(r.name).pathname)
        .filter((p) => p.endsWith(".js")),
    );
    const kib = Math.ceil(
      [...new Set(js)].reduce((sum, path) => sum + gzipSync(readFileSync("dist" + path)).length, 0) / 1024,
    );
    const link = (name) => page.getByRole("link", { name, exact: true });
    await link("Planner").click();
    await page.getByText("Dated items (3)").waitFor();
    await link("Dashboard").click();
    await page.getByText("Next deadlines").waitFor();
    const warm = stamp();
    await link("Planner").click();
    await page.getByText("Dated items (3)").waitFor();
    const agenda = stamp() - warm;
    await link("Backup").click();
    page.on("dialog", (d) => d.accept());
    const data = {
      meta: { version: 2, createdAt: "", theme: "light", focusSchoolId: null, autoSnapshot: false },
      universities: [],
      essays: [],
      storyVault: [],
      reusableBlocks: [],
      snapshots: [],
      dailySnapshots: [],
      tasks: Array.from({ length: 500 }, (_, i) => ({
        id: String(i),
        title: "Task " + i,
        universityId: "",
        priority: "normal",
        status: "todo",
        notes: "",
        dueDate: "2028-01-01",
      })),
    };
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "test.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await page.getByText("Import complete.").waitFor();
    await link("Planner").click();
    await page.getByText("Dated items (500)").waitFor();
    const filter = stamp();
    await page.locator("#globalSearch").fill("Task 499");
    await page.getByText("Dated items (1)").waitFor();
    const filtered = stamp() - filter;
    const median = [...visits].sort((a, b) => a - b)[2];
    console.log({ visits, median, agenda, kib, filtered, errors });
    assert(median < 1500 && agenda < 500 && kib < 400 && filtered < 500 && !errors.length);
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
