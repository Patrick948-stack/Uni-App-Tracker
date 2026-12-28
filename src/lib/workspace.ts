import { create } from "zustand";
import { useAppStore } from "@/store/useAppStore";

const encoder = new TextEncoder();
// Keep the original storage and file identifiers so early builds still open.
const prefix = "admitleaf:1:";
const legacy = "uah:v2";
export const useSaveState = create<{ status: "Saving" | "Saved" | "Unsaved" }>(() => ({ status: "Saved" }));

function encode(bytes: Uint8Array) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 8192) result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
}
function decode(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function derive(password: string, salt: string) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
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
    !confirm("Some changes could not be saved. Lock and lose unsaved changes?")
  )
    return;
  // Hide the unlocked DOM immediately, even if the reload takes time.
  document.body.hidden = true;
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
  mode: "create" | "open" | "restore" | "migrate",
  file?: File,
) {
  if (!navigator.locks || !crypto.subtle) throw Error("Use a modern browser over HTTPS or localhost.");
  const id = prefix + name.trim().toLowerCase();
  if (!name.trim()) throw Error("Enter a workspace name.");
  const backup = mode === "restore" ? await file?.text() : undefined;
  if (mode === "restore" && !backup) throw Error("Choose an encrypted backup.");
  // Keep the exclusive lock until this page closes. Different workspaces are independent.
  return new Promise<void>((resolve, reject) => {
    navigator.locks
      .request(id, { ifAvailable: true }, async (held) => {
        if (!held) throw Error("This workspace is open in another tab. Lock it there first.");
        const current = localStorage.getItem(id);
        if (mode !== "open" && current) throw Error("That name is in use. Choose another or unlock it.");
        if (mode === "open" && !current) throw Error("Check your workspace name and passphrase.");
        const record = JSON.parse(backup ?? current ?? "null");
        if ((mode === "restore" || mode === "open") && record?.format !== "admitleaf-1")
          throw Error("Choose a Quill encrypted backup.");
        const salt = record?.salt ?? encode(crypto.getRandomValues(new Uint8Array(16)));
        const key = await derive(password, salt);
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
        async function encrypt() {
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
        async function write() {
          localStorage.setItem(id, await encrypt());
        }
        if (!current) await write();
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
        useAppStore.getState().recordProgress();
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
