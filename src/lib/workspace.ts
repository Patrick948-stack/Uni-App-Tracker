import {
  accountId,
  resetAccount,
  enableRecovery,
  authenticate,
  connect,
  hosted,
  SyncError,
  type Session,
  type SyncStatus,
  type Cache,
} from "./cloud";
import { create } from "zustand";
import { useAppStore } from "@/store/useAppStore";

const encoder = new TextEncoder();
// Keep the original storage and file identifiers so early builds still open.
const prefix = "admitleaf:1:";
const legacy = "uah:v2";
export const useSaveState = create<{
  enroll?: { email: string; verify: (code: string) => Promise<void> };
  sync?: SyncStatus;
  status: "Saving" | "Saved" | "Unsaved";
}>(() => ({
  status: "Saved",
}));

export const saveLabel = (s: ReturnType<typeof useSaveState.getState>) =>
  s.status === "Saved" ? (s.sync ?? s.status) : s.status;
let connection: ReturnType<typeof connect> | undefined;
export const retrySync = () => connection?.check();
function encode(bytes: Uint8Array) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 8192) result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
}
function decode(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function derive(password: string, salt: string, extractable = false) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    extractable,
    ["encrypt", "decrypt"],
  );
}

const exportKey = async (key: CryptoKey) => encode(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
export async function resetPassword(email: string, password: string, code: string) {
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive(password, salt, true);
  await resetAccount(email.trim().toLowerCase(), password, salt, await exportKey(key), code);
}

async function encryptCurrent(key: CryptoKey, salt: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = JSON.stringify(useAppStore.getState());
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(plain));
  return JSON.stringify({
    format: "admitleaf-1",
    salt,
    iv: encode(iv),
    data: encode(new Uint8Array(data)),
  });
}

export async function recoveryContents(code: string) {
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  return encryptCurrent(await derive(code, salt), salt);
}

let pending = Promise.resolve();
let encryptBackup: () => Promise<string>;
let revision = 0;
let retry = () => {};

export function retrySave() {
  retry();
}

export async function backupContents() {
  await pending;
  return encryptBackup();
}

export async function lock() {
  await pending;
  if (
    useSaveState.getState().status !== "Saved" &&
    !confirm("Some changes could not be saved. Sign out and lose unsaved changes?")
  )
    return;

  // Hide the unlocked DOM immediately, even if the reload takes time.
  document.body.hidden = true;
  await connection?.signOut();
  window.location.reload();
}

export function hasLegacy() {
  try {
    return !!localStorage.getItem(legacy);
  } catch {
    return false;
  }
}

export async function enter(
  name: string,
  password: string,
  mode: "create" | "open" | "restore" | "migrate" | "link",
  file?: File,
  sync = false,
  oldName = "",
  code = "",
) {
  if (!navigator.locks || !crypto.subtle) throw Error("Use a modern browser over HTTPS or localhost.");
  const email = name.trim().toLowerCase();
  const storageId = async (value: string) =>
    value.includes("@") && localStorage.getItem(prefix + value) === null
      ? "quill:account:" + (await accountId(value))
      : prefix + value;
  const id = await storageId(email);
  const source = await storageId(oldName.trim().toLowerCase());
  if (!name.trim()) throw Error("Enter your email address.");
  const backup = mode === "restore" ? await file?.text() : undefined;
  if (mode === "restore" && !backup) throw Error("Choose an encrypted backup.");
  // Keep the exclusive lock until this page closes. Different workspaces are independent.
  return new Promise<void>((resolve, reject) => {
    navigator.locks
      .request(id, { ifAvailable: true }, async (held) => {
        if (!held) throw Error("This workspace is open in another tab. Sign out there first.");
        const current = localStorage.getItem(id);
        if (mode !== "open" && current && !(mode === "link" && source === id))
          throw Error("This profile already exists on this device. Sign in instead.");
        const cached: Cache | null = JSON.parse(
          (mode === "link" ? localStorage.getItem(source) : current) ?? "null",
        );
        let session: Session | undefined;
        let record: Cache | null = backup ? JSON.parse(backup) : cached;
        if (mode === "link" && (!cached || cached.cloud))
          throw Error("Enter the name of a local profile on this device.");
        if (mode === "open" && hosted && email.includes("@") && (!cached || cached.cloud)) {
          try {
            session = await authenticate(email, password);
          } catch (e) {
            if (!cached || !(e instanceof SyncError) || (e.code !== 0 && e.code < 500)) throw e;
          }
          if (session && !(cached?.cloud?.dirty && cached.cloud.version === session.version))
            record = session.record;
        }
        if (mode === "open" && !record) throw Error("Check your email address and password on this device.");
        if ((mode === "restore" || mode === "open" || mode === "link") && record?.format !== "admitleaf-1")
          throw Error("Choose a Quill encrypted backup.");
        const salt = record?.salt ?? encode(crypto.getRandomValues(new Uint8Array(16)));
        const key = await derive(password, salt, !!code || session?.verified === false);
        if (record) {
          const bytes = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: decode(record.iv) },
            key,
            decode(record.data),
          );
          if (!useAppStore.getState().importState(JSON.parse(new TextDecoder().decode(bytes))))
            throw Error("Invalid workspace data.");
        } else {
          useAppStore.getState().resetAll();
          if (
            mode === "migrate" &&
            !useAppStore.getState().importState(JSON.parse(localStorage.getItem(legacy)!).state)
          )
            throw Error("Could not read old data. Original data preserved.");
        }
        const encrypt = () => encryptCurrent(key, salt);
        if (hosted && (mode === "link" || (mode === "create" && sync))) {
          if (mode === "link" && source !== id && localStorage.getItem(source) !== JSON.stringify(cached))
            throw Error("Close your other tab and try again.");
          session = await authenticate(
            email,
            password,
            JSON.parse(await encrypt()),
            code ? { email, key: await exportKey(key), code } : undefined,
          );
          record = session.record;
        }
        const notify = (sync: SyncStatus) => useSaveState.setState({ sync });
        if (session && record) {
          if (cached?.cloud?.dirty && cached.cloud.version !== session.version) {
            const copy = "recovery-" + crypto.randomUUID().slice(0, 12);
            localStorage.setItem(prefix + copy, JSON.stringify({ ...cached, cloud: undefined }));
            alert(
              "Another device saved changes first. Opening that version. To see your separate edits, sign in on this device with the name " +
                copy +
                " and the password used for those edits. Save this name.",
            );
          }
          localStorage.setItem(
            id,
            JSON.stringify({
              ...record,
              cloud: { version: session.version, dirty: record === cached && !!cached.cloud?.dirty },
            }),
          );
          connection = connect(id, session, notify);
          if (session.verified === false) {
            const token = session.token;
            useSaveState.setState({
              enroll: {
                email,
                verify: async (code) => {
                  await enableRecovery(token, email, await exportKey(key), code);
                  useSaveState.setState({ enroll: undefined });
                },
              },
            });
          }
        } else if (cached?.cloud) notify("Sign in again");
        else if (!current) localStorage.setItem(id, await encrypt());
        async function write() {
          const value = await encrypt();
          if (connection) connection.write(JSON.parse(value));
          else if (cached?.cloud)
            localStorage.setItem(
              id,
              JSON.stringify({ ...JSON.parse(value), cloud: { ...cached.cloud, dirty: true } }),
            );
          else localStorage.setItem(id, value);
        }
        if (mode === "migrate") localStorage.removeItem(legacy);
        encryptBackup = encrypt;
        retry = () => {
          const number = ++revision;
          useSaveState.setState({ status: "Saving" });
          pending = pending.then(async () => {
            if (number !== revision) return;
            try {
              await write();
              if (number === revision) useSaveState.setState({ status: "Saved" });
            } catch {
              if (number === revision) useSaveState.setState({ status: "Unsaved" });
            }
          });
        };
        useAppStore.subscribe((state, previous) => {
          if (state.tasks !== previous.tasks) state.recordProgress();
          retry();
        });

        window.addEventListener("pagehide", () => {
          document.body.hidden = true;
        });
        window.addEventListener("pageshow", (event) => {
          if (event.persisted) window.location.reload();
        });
        window.addEventListener("beforeunload", (event) => {
          if (document.body.hidden) return;
          if (useSaveState.getState().status !== "Saved") event.preventDefault();
        });
        resolve();
        await new Promise<never>(() => {});
      })
      .catch(reject);
  });
}
