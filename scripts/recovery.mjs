// Exercise the built client and real API handler with disposable Postgres and a fake inbox.
import { mock } from "node:test";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";

const db = new PGlite();
const run = async (client, { text, values }) => (await client.query(text, values)).rows;
function neon() {
  function sql(parts, ...values) {
    const query = { text: parts.reduce((s, x, i) => s + "$" + i + x), values };
    return {
      ...query,
      then(resolve, reject) {
        return run(db, query).then(resolve, reject);
      },
    };
  }
  sql.transaction = (queries) =>
    db.transaction(async (tx) => {
      const results = [];
      for (const query of queries) results.push(await run(tx, query));
      return results;
    });
  return sql;
}
mock.module("@neondatabase/serverless", { namedExports: { neon } });
const inbox = new Map();
mock.module("@descope/node-sdk", {
  defaultExport: () => ({
    otp: {
      signUpOrIn: {
        email: async (email) => {
          inbox.set(email, "759342");
          return { ok: true };
        },
      },
      verify: {
        email: async (email, code) => {
          if (inbox.get(email) !== code) return { ok: false };
          inbox.delete(email);
          return { ok: true, data: { user: { email, verifiedEmail: true } } };
        },
      },
    },
  }),
});
process.env.DATABASE_URL = "isolated";
process.env.QUILL_RECOVERY_KEY = randomBytes(32).toString("hex");
process.env.DESCOPE_PROJECT_ID = "mock";
const { default: api } = await import("../api/sync.ts");
const origin = "https://quill-test.vercel.app";
const web = await preview({ preview: { host: "127.0.0.1", port: 4298, strictPort: true } });
const browser = await chromium.launch();
const address = "student@example.com";
const first = randomBytes(16).toString("hex"),
  second = randomBytes(16).toString("hex");
let session, signup;
async function device(mobile = false) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 950 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(10000);
  await p.route(origin + "/**", async (route) => {
    const r = route.request(),
      path = new URL(r.url()).pathname;
    if (path !== "/api/sync")
      return route.fulfill({ response: await p.request.get("http://127.0.0.1:4298" + path) });
    const req = new Request(r.url(), { headers: r.headers(), method: r.method(), body: r.postData() });
    const res = await api.fetch(req);
    const data = await res.json();
    if (r.postDataJSON()?.action === "signup" && res.ok) {
      session = data.token;
      signup = r.postDataJSON();
    }
    if (res.status >= 500) console.error("API failure", r.postDataJSON()?.action);
    await route.fulfill({ status: res.status, json: data });
  });
  await p.goto(origin);
  return p;
}
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const submit = (page) => page.locator('button[type="submit"]').click();
async function credentials(p, pw, confirm = false) {
  await p.locator("#password").fill(pw);
  if (confirm) await p.locator("#confirm").fill(pw);
  await submit(p);
}
async function login(p, pw, email = address) {
  await p.locator("#name").fill(email);
  await credentials(p, pw);
}
const drafts = (p) => p.getByRole("link", { name: "Essays", exact: true }).click();
const synced = (p) => expect(p.getByText("Synced", { exact: true }).last()).toBeVisible({ timeout: 10000 });
const post = async (data, token) =>
  api.fetch(
    new Request(origin + "/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(data),
    }),
  );
try {
  const a = await device();
  await a.getByText("Forgot password?", { exact: true }).waitFor();
  await click(a, "Sign up");
  await a.locator("#name").fill(address);
  await submit(a);
  await a.locator("#code").fill(inbox.get(address));
  await credentials(a, first, true);
  await a.getByRole("button", { name: /skip/i }).click();
  await drafts(a);
  await a.locator("#richEditor").fill("My recovered essay");
  await synced(a);
  const old = session;
  assert.equal((await post({ ...signup, verification: undefined }, old)).status, 403);
  const b = await device(true);
  await click(b, "Forgot password?");
  await b.locator("#name").fill(address);
  await submit(b);
  await b.locator("#code").fill("111111");
  await credentials(b, second, true);
  await expect(b.getByRole("alert")).toContainText("invalid");
  await b.locator("#code").fill(inbox.get(address));
  await submit(b);
  await expect(b.getByRole("status")).toContainText("Password updated");
  assert.equal((await post({ action: "check", version: crypto.randomUUID() }, old)).status, 401);
  await login(b, first);
  await expect(b.getByRole("alert")).toContainText("Check your email");
  await login(b, second);
  await drafts(b);
  await expect(b.locator("#richEditor")).toHaveText("My recovered essay");
  await b.getByText("Version history", { exact: true }).click();
  await b.locator("summary").first().click();
  await expect(b.locator("details").first()).toContainText("My recovered essay");
  const { rows } = await db.query("SELECT * FROM quill_accounts");
  assert(rows[0].recovery);
  for (const value of [first, second, address, signup.verification.key, "My recovered essay"])
    assert(!JSON.stringify(rows).includes(value));
  console.log(
    "Verified registration, wrong code, reset, old password rejection, session revocation, essay and history recovery.",
  );
  // Simulate a previously unverified profile using the old signup flow.
  process.env.DESCOPE_PROJECT_ID = "";
  process.env.NEXT_PUBLIC_DESCOPE_PROJECT_ID = "";
  const c = await device(),
    email = "legacy@example.com";
  await click(c, "Sign up");
  await c.locator("#name").fill(email);
  await credentials(c, first, true);
  await c.getByRole("button", { name: /skip/i }).click();
  await click(c, "Sign out");
  await c.locator("#name").waitFor();
  process.env.DESCOPE_PROJECT_ID = "mock";
  await c.reload();
  await login(c, first, email);
  await click(c, "Verify email");
  await c.locator("#code").fill(inbox.get(email));
  await click(c, "Confirm code");
  await expect(c.getByText(/Email verified/)).toBeVisible();
  console.log("Older accounts can enable verified recovery.");
} finally {
  await browser.close();
  web.httpServer.close();
  await db.close();
}
