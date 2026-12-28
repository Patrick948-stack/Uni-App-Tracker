import { neon } from "@neondatabase/serverless";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const envelope = z
  .object({
    format: z.literal("admitleaf-1"),
    salt: z.base64().length(24),
    iv: z.base64().length(16),
    data: z.base64().min(24).max(2_000_000),
  })
  .strict();
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signup"), account: hash, record: envelope }),
  z.object({ action: z.literal("signin"), account: hash }),
  z.object({ action: z.literal("save"), version: z.uuid(), record: envelope }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("check"), version: z.uuid() }),
]);
const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
let ready: Promise<void> | undefined;
async function init(sql: ReturnType<typeof neon<false, false>>) {
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS quill_accounts (account text PRIMARY KEY, verifier text NOT NULL, version uuid NOT NULL DEFAULT gen_random_uuid(), record jsonb NOT NULL)`,
    sql`CREATE TABLE IF NOT EXISTS quill_sessions (token text PRIMARY KEY,account text NOT NULL REFERENCES quill_accounts ON DELETE CASCADE, expires timestamptz NOT NULL)`,
    sql`CREATE TABLE IF NOT EXISTS quill_attempts (bucket text PRIMARY KEY, hits int NOT NULL, expires timestamptz NOT NULL)`,
  ]);
}
export default {
  async fetch(request: Request) {
    if (!process.env.DATABASE_URL) return reply({}, 503);
    if (request.method === "GET") return reply({ sync: true });
    if (request.method !== "POST" || request.headers.get("content-type") !== "application/json")
      return reply({}, 405);
    const origin = request.headers.get("origin");
    if (origin && new URL(request.url).origin !== origin) return reply({}, 403);
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!bearer) return reply({}, 401);
    const secret = digest(bearer);
    if (Number(request.headers.get("content-length")) > 2_010_000) return reply({}, 413);
    try {
      const parsed = input.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return reply({}, 400);
      const body = parsed.data;
      const sql = neon(process.env.DATABASE_URL);
      await (ready ??= init(sql).catch((e) => {
        ready = undefined;
        throw e;
      }));
      if (body.action === "signup" || body.action === "signin") {
        const ip =
          request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local";
        const bucket = digest(ip + ":" + body.action);
        const [limit] = await sql`INSERT INTO quill_attempts VALUES (${bucket},1,now()+interval '10 minutes')
       ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN quill_attempts.expires<now() THEN 1 ELSE quill_attempts.hits+1 END,
       expires=CASE WHEN quill_attempts.expires<now() THEN now()+interval '10 minutes' ELSE quill_attempts.expires END RETURNING hits`;
        if (limit.hits > (body.action === "signup" ? 12 : 60)) return reply({}, 429);
        const token = randomBytes(32).toString("hex");
        const commands = [
          sql`DELETE FROM quill_sessions WHERE expires < now()`,
          sql`DELETE FROM quill_attempts WHERE expires < now()`,
        ];
        if (body.action === "signup")
          commands.push(
            sql`INSERT INTO quill_accounts(account,verifier,record) VALUES (${body.account},${secret},${JSON.stringify(body.record)}::jsonb)`,
          );
        commands.push(
          sql`INSERT INTO quill_sessions SELECT ${digest(token)},account,now()+interval '12 hours' FROM quill_accounts WHERE account=${body.account} AND verifier=${secret}`,
          sql`SELECT version,record FROM quill_accounts WHERE account=${body.account} AND verifier=${secret}`,
        );
        const result = await sql.transaction(commands);
        const row = result.at(-1)?.[0];
        return row ? reply({ ...row, token }) : reply({}, 401);
      }
      if (body.action === "signout") {
        await sql`DELETE FROM quill_sessions WHERE token=${secret}`;
        return reply({ ok: true });
      }
      const [session] = await sql`SELECT account FROM quill_sessions WHERE token=${secret} AND expires>now()`;
      if (!session) return reply({}, 401);
      if (body.action === "check") {
        const [row] =
          await sql`SELECT version=${body.version} AS current FROM quill_accounts WHERE account=${session.account}`;
        return reply({ current: row.current });
      }
      // Reject a stale write atomically, even when requests arrive together.
      const [saved] =
        await sql`UPDATE quill_accounts SET record=${JSON.stringify(body.record)}::jsonb,version=gen_random_uuid()
       WHERE account=${session.account} AND version=${body.version} RETURNING version`;
      return saved ? reply(saved) : reply({}, 409);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") return reply({}, 409);
      return reply({}, 503);
    }
  },
};
