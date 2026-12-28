// Run after npm run build. The tour only touches a disposable local browser profile.
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { randomUUID } from "node:crypto";

const server = await preview({ preview: { host: "127.0.0.1", port: 4299, strictPort: true } });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 870 },
    reducedMotion: "reduce",
    timezoneId: "America/New_York",
  });
  p.setDefaultTimeout(6000);
  const date = (day) => new Date("2027-10-" + String(day).padStart(2, "0") + "T18:30:00Z");
  await p.clock.setFixedTime(date(5));
  const link = (name) => p.getByRole("link", { name, exact: true }).click();
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  async function photo(name) {
    await p.mouse.move(0, 0);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(650);
    await p.screenshot({ path: "docs/screenshots/quill-" + name + ".png", animations: "disabled" });
  }
  await p.goto("http://127.0.0.1:4299");
  await button("Sign up");
  const pw = randomUUID();
  await p.locator("#name").fill("demo@example.com");
  for (const selector of ["#password", "#confirm"]) await p.locator(selector).fill(pw);
  await p.locator("button[type=submit]").click();
  await p.getByRole("button", { name: /skip/i }).click();
  await p.getByText("Next deadlines").waitFor();
  await link("Planner");
  await button("Letters & interviews");
  await p.getByLabel("Planner school").selectOption({ index: 1 });
  await p.getByLabel("Recommender").fill("Dr. Rivera");
  await button("Add");
  await p.getByLabel("Follow up").fill("2027-10-22");
  await p.getByLabel("Interview date").fill("2027-11-02");
  await p.getByLabel("Expected decision").fill("2027-12-18");
  async function returnOn(day) {
    await button("Sign out");
    await p.locator("#name").waitFor();
    await p.clock.setFixedTime(date(day));
    await p.locator("#name").fill("demo@example.com");
    await p.locator("#password").fill(pw);
    await button("Sign in");
  }
  await returnOn(9);
  await link("Essays");
  const editor = p.locator("#richEditor");
  await editor.fill("I found my first research question beside a creek near my school.");
  await returnOn(13);
  await editor.fill(
    "For three months, I took the long way home from school. On Tuesdays, I stopped at Willow Creek with a glass jar, a thermometer and a notebook.",
  );
  await returnOn(17);
  await p.locator("#essayPrompt").fill("What would you like to explore at our university, and why?");
  await editor.fill(
    "For three months, I took the long way home from school. Every Tuesday, I stopped at Willow Creek with a glass jar, a thermometer and a notebook.\n\nOur class had mapped a drop in water quality after heavy rain. I wanted to know why it happened only downstream of the playground. The first clue came from a groundskeeper who showed me where the storm drains emptied.",
  );
  await p.waitForTimeout(2200);
  await photo("essays");
  await link("History");
  await p.locator("summary").first().click();
  await photo("history");
  await link("Dashboard");
  await p.getByText("Next deadlines").waitFor();
  await photo("dashboard");
  await link("Planner");
  await p.getByText(/Dated items/).waitFor();
  await photo("agenda");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByLabel("Toggle light/night mode").click();
  await photo("planner");
} finally {
  await browser.close();
  server.httpServer.close();
}
