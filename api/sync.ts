import Descope from "@descope/node-sdk";
import { neon } from "@neondatabase/serverless";
import { createHash, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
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
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const verification = {
  email,
  code: z.string().regex(/^\d{6}$/),
  key: z
    .base64()
    .length(44)
    .refine((v) => Buffer.from(v, "base64").length === 32),
};
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), email }),
  z.object({ action: z.literal("reset"), ...verification, salt: z.base64().length(24) }),
  z.object({ action: z.literal("enable"), ...verification }),
  z.object({
    action: z.literal("signup"),
    account: hash,
    record: envelope,
    verification: z.object(verification).optional(),
  }),
  z.object({ action: z.literal("signin"), account: hash }),
  z.object({ action: z.literal("save"), version: z.uuid(), record: envelope }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("check"), version: z.uuid() }),
]);
const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
type RecordData = z.infer<typeof envelope>;
// Wire format matches Web Crypto AES-GCM (authentication tag follows ciphertext).
function seal(key: Buffer, plain: Buffer, aad: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad));
  const data = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return { iv: iv.toString("base64"), data: data.toString("base64") };
}
function open(key: Buffer, box: { iv: string; data: string }, aad: string) {
  const data = Buffer.from(box.data, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key, Buffer.from(box.iv, "base64"));
  cipher.setAAD(Buffer.from(aad));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([cipher.update(data.subarray(0, -16)), cipher.final()]);
}
function recoveryKey() {
  const key = process.env.QUILL_RECOVERY_KEY?.trim();
  if (!key || !hash.safeParse(key).success) throw Error("Missing recovery configuration");
  return Buffer.from(key, "hex");
}
function wrap(account: string, salt: string, key: Buffer) {
  return JSON.stringify(seal(recoveryKey(), key, account + ":" + salt));
}
function rekey(
  account: string,
  record: RecordData,
  box: { iv: string; data: string },
  salt: string,
  key: Buffer,
) {
  const old = open(recoveryKey(), box, account + ":" + record.salt);
  const plain = open(old, record, "");
  return { ...record, salt, ...seal(key, plain, "") };
}
const project = () => process.env.DESCOPE_PROJECT_ID || process.env.NEXT_PUBLIC_DESCOPE_PROJECT_ID;
const configured = () => Boolean(project() && hash.safeParse(process.env.QUILL_RECOVERY_KEY?.trim()).success);
let ready: Promise<void> | undefined;
async function init(sql: ReturnType<typeof neon<false, false>>) {
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS quill_accounts (account text PRIMARY KEY, verifier text NOT NULL, version uuid NOT NULL DEFAULT gen_random_uuid(), record jsonb NOT NULL)`,
    sql`ALTER TABLE quill_accounts ADD COLUMN IF NOT EXISTS recovery jsonb`,
    sql`CREATE TABLE IF NOT EXISTS quill_sessions (token text PRIMARY KEY,account text NOT NULL REFERENCES quill_accounts ON DELETE CASCADE, expires timestamptz NOT NULL)`,
    sql`CREATE TABLE IF NOT EXISTS quill_attempts (bucket text PRIMARY KEY, hits int NOT NULL, expires timestamptz NOT NULL)`,
  ]);
}
export default {
  async fetch(request: Request) {
    if (!process.env.DATABASE_URL) return reply({}, 503);
    if (request.method === "GET") return reply({ sync: true, recovery: configured() });
    if (request.method !== "POST" || request.headers.get("content-type") !== "application/json")
      return reply({}, 405);
    const origin = request.headers.get("origin");
    if (origin && new URL(request.url).origin !== origin) return reply({}, 403);
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];

    if (Number(request.headers.get("content-length")) > 2_010_000) return reply({}, 413);
    try {
      const parsed = input.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return reply({}, 400);
      const body = parsed.data;
      if (body.action !== "send" && !bearer) return reply({}, 401);
      const secret = digest(bearer ?? "");
      const sql = neon(process.env.DATABASE_URL);
      await (ready ??= init(sql).catch((e) => {
        ready = undefined;
        throw e;
      }));
      const ip = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local";
      async function limited(name: string, cap: number) {
        const bucket = digest(name);
        const [limit] = await sql`INSERT INTO quill_attempts VALUES (${bucket},1,now()+interval '10 minutes')
       ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN quill_attempts.expires<now() THEN 1 ELSE quill_attempts.hits+1 END,
       expires=CASE WHEN quill_attempts.expires<now() THEN now()+interval '10 minutes' ELSE quill_attempts.expires END RETURNING hits`;
        return limit.hits > cap;
      }
      if (body.action === "send") {
        if (!configured()) return reply({}, 503);
        if ((await limited("mail:" + ip, 12)) || (await limited("mailbox:" + body.email, 3)))
          return reply({}, 429);
        // Identical flow for existing and unknown accounts. Never reveal membership before verification.
        const sent = await Descope({ projectId: project()! }).otp.signUpOrIn.email(body.email);
        return sent.ok ? reply({ sent: true }) : reply({}, 503);
      }
      let recovery: string | null = null;
      if (
        body.action === "reset" ||
        body.action === "enable" ||
        (body.action === "signup" && (project() || body.verification))
      ) {
        const info = body.action === "signup" ? body.verification : body;
        if (!configured() || !info) return reply({}, 403);
        const account = digest(info.email);
        if (body.action === "signup" && account !== body.account) return reply({}, 403);
        if ((await limited("otp:" + ip, 30)) || (await limited("verify:" + account, 10)))
          return reply({}, 429);
        const result = await Descope({ projectId: project()! }).otp.verify.email(info.email, info.code);
        const user = result.data?.user;
        if (!result.ok || !user?.verifiedEmail || user.email?.trim().toLowerCase() !== info.email)
          return reply({}, 403);
        const key = Buffer.from(info.key, "base64");
        if (body.action === "signup") {
          open(key, body.record, "");
          recovery = wrap(account, body.record.salt, key);
        } else {
          const [row] =
            await sql`SELECT record,version,recovery FROM quill_accounts WHERE account=${account} AND (${body.action === "reset"} OR EXISTS(SELECT 1 FROM quill_sessions s WHERE s.account=quill_accounts.account AND s.token=${secret} AND expires>now()))`;
          if (!row || (body.action === "reset" && !row.recovery)) return reply({}, 422);
          if (body.action === "enable") {
            open(key, row.record, "");
            const [enabled] =
              await sql`UPDATE quill_accounts SET recovery=${wrap(account, row.record.salt, key)}::jsonb WHERE account=${account} AND version=${row.version} AND recovery IS NULL AND EXISTS(SELECT 1 FROM quill_sessions s WHERE s.account=quill_accounts.account AND s.token=${secret} AND expires>now()) RETURNING version`;
            return enabled ? reply({ verified: true }) : reply({}, 409);
          }
          const record = rekey(account, row.record, row.recovery, body.salt, key);
          // Serialize against sign-in. A racing edit aborts the reset without replacing the new draft.
          const result = await sql.transaction([
            sql`UPDATE quill_accounts SET recovery=${wrap(account, body.salt, key)}::jsonb,verifier=${secret},version=gen_random_uuid(),record=${JSON.stringify(record)}::jsonb WHERE account=${account} AND version=${row.version} RETURNING account`,
            sql`DELETE FROM quill_sessions WHERE account=${account} AND EXISTS(SELECT 1 FROM quill_accounts WHERE account=${account} AND verifier=${secret})`,
          ]);
          return result[0].length ? reply({ reset: true }) : reply({}, 409);
        }
      }
      if (body.action === "signup" || body.action === "signin") {
        if (await limited(ip + ":" + body.action, body.action === "signup" ? 12 : 60)) return reply({}, 429);
        const token = randomBytes(32).toString("hex");
        const commands = [
          sql`DELETE FROM quill_sessions WHERE expires < now()`,
          sql`DELETE FROM quill_attempts WHERE expires < now()`,
        ];
        if (body.action === "signup")
          commands.push(
            sql`INSERT INTO quill_accounts(account,verifier,record,recovery) VALUES (${body.account},${secret},${JSON.stringify(body.record)}::jsonb,${recovery}::jsonb)`,
          );
        commands.push(
          sql`SELECT account FROM quill_accounts WHERE account=${body.account} AND verifier=${secret} FOR UPDATE`,
          sql`INSERT INTO quill_sessions SELECT ${digest(token)},account,now()+interval '12 hours' FROM quill_accounts WHERE account=${body.account} AND verifier=${secret}`,
          sql`SELECT version,record,recovery IS NOT NULL AS verified FROM quill_accounts WHERE account=${body.account} AND verifier=${secret}`,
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
       WHERE account=${session.account} AND version=${body.version} AND record->>'salt'=${body.record.salt} RETURNING version`;
      return saved ? reply(saved) : reply({}, 409);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") return reply({}, 409);
      return reply({}, 503);
    }
  },
};
