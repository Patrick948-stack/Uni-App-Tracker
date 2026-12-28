export const hosted = location.hostname.endsWith(".vercel.app") || import.meta.env.VITE_SYNC === "true";
export type Envelope = { format: string; salt: string; iv: string; data: string };
export type Cache = Envelope & { cloud?: { version: string; dirty: boolean } };
export type Session = { verified?: boolean; token: string; version: string; record: Envelope };
export class SyncError extends Error {
  constructor(publicCode: number, message: string) {
    super(message);
    this.code = publicCode;
  }
  code: number;
}
async function request<T>(secret: string, body: object): Promise<T> {
  const response = await fetch("/api/sync", {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout("action" in body && body.action === "signout" ? 2500 : 15000),
    headers: { "Content-Type": "application/json", ...(secret ? { Authorization: "Bearer " + secret } : {}) },
    body: JSON.stringify(body),
  }).catch(() => null);
  const code = response?.status ?? 0;
  if (!response?.ok)
    throw new SyncError(
      code,
      code === 403
        ? "That verification code is invalid or expired. Request a new code and try again."
        : code === 422
          ? "Email recovery isn’t enabled for this address. Older accounts need to sign in and verify first."
          : code === 409 && "action" in body && body.action !== "signup"
            ? "Your drafts changed on another device. Request a fresh code and try again."
            : code === 409
              ? "This email is already registered. Try signing in."
              : code === 401
                ? "Check your email address and password."
                : code === 429
                  ? "Too many attempts. Try again in 10 minutes."
                  : code === 413 || code === 400
                    ? "Account data exceeds the sync limit or is invalid."
                    : "Sync unavailable. Check your connection and try again.",
    );
  return response.json();
}
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, "0")).join("");
export const accountId = async (email: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)));
export async function sendCode(email: string) {
  return request("", { action: "send", email });
}
async function loginProof(email: string, password: string) {
  const enc = new TextEncoder();

  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const proof = hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode("quill-login-v1:" + email), iterations: 600000, hash: "SHA-256" },
      key,
      256,
    ),
  );
  return proof;
}
export async function authenticate(
  email: string,
  password: string,
  record?: Envelope,
  verification?: { email: string; code: string; key: string },
) {
  return request<Session>(await loginProof(email, password), {
    action: record ? "signup" : "signin",
    account: await accountId(email),
    record,
    verification,
  });
}
export async function resetAccount(email: string, password: string, salt: string, key: string, code: string) {
  return request(await loginProof(email, password), { action: "reset", email, salt, key, code });
}
export async function enableRecovery(token: string, email: string, key: string, code: string) {
  return request(token, { action: "enable", email, key, code });
}
export type SyncStatus = "Synced" | "Syncing…" | "Offline" | "Sign in again" | "Newer version" | "Sync limit";
export function connect(id: string, session: Session, notify: (s: SyncStatus) => void) {
  let { version } = session;
  const read = (): Cache => JSON.parse(localStorage.getItem(id)!);
  let timer = 0;
  let active: Promise<void> | undefined;
  let stale = false;
  function failure(e: unknown) {
    const code = e instanceof SyncError ? e.code : 0;
    if (code === 409) stale = true;
    notify(
      stale
        ? "Newer version"
        : code === 401
          ? "Sign in again"
          : code === 400 || code === 413
            ? "Sync limit"
            : "Offline",
    );
  }
  async function upload() {
    while (!stale) {
      const { cloud, ...record } = read();
      if (!cloud?.dirty) return;
      notify("Syncing…");
      const result = await request<{ version: string }>(session.token, { action: "save", version, record });
      version = result.version;
      const latest = read();
      const dirty = latest.iv !== record.iv;
      localStorage.setItem(id, JSON.stringify({ ...latest, cloud: { version, dirty } }));
      if (!dirty) notify("Synced");
    }
  }
  function flush() {
    clearTimeout(timer);
    timer = 0;
    return (active ??= upload()
      .catch(failure)
      .finally(() => {
        active = undefined;
      }));
  }
  async function check() {
    if (stale || active || document.hidden) return;
    if (read().cloud?.dirty) return flush();
    const base = version;
    try {
      const result = await request<{ current: boolean }>(session.token, { action: "check", version });
      if (base !== version || active || read().cloud?.dirty) return;
      if (!result.current) stale = true;
      notify(stale ? "Newer version" : "Synced");
    } catch (e) {
      if (!active && !stale) failure(e);
    }
  }
  window.addEventListener("online", check);
  document.addEventListener("visibilitychange", () => (document.hidden ? void flush() : void check()));
  notify("Synced");
  if (read().cloud?.dirty) void flush();
  return {
    async signOut() {
      await flush();
      // Best effort when disconnected. The token exists only in this page and expires server-side.
      await request(session.token, { action: "signout" }).catch(() => undefined);
    },
    check,
    write(record: Envelope) {
      localStorage.setItem(id, JSON.stringify({ ...record, cloud: { version, dirty: true } }));
      if (stale) return;
      notify("Syncing…");
      if (!timer) timer = window.setTimeout(flush, 1500);
    },
  };
}
