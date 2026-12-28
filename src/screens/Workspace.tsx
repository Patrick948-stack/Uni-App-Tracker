import { useEffect, useState, type ReactNode } from "react";
import { enter, hasLegacy, lock, retrySave, useSaveState } from "@/lib/workspace";
import { exportJSON } from "@/lib/backup";
import { Button } from "@/components/ui/Button";
import { Input, FormRow, Select } from "@/components/ui/Field";

export function Brand() {
  return (
    <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
      <img width="34" height="34" src={import.meta.env.BASE_URL + "favicon.svg"} alt="" />
      Quill
    </div>
  );
}

export function Workspace({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Parameters<typeof enter>[2]>("open");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const status = useSaveState((s) => s.status);
  useEffect(() => {
    if (!open) return;
    let last = Date.now();
    const check = () => {
      if (Date.now() - last >= 15 * 60000) {
        last = Date.now();
        void lock();
      }
    };
    const activity = () => {
      check();
      last = Date.now();
    };
    const timer = setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("keydown", activity);
    window.addEventListener("pointerdown", activity);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("pointerdown", activity);
    };
  }, [open]);

  if (open)
    return (
      <>
        {status === "Unsaved" && (
          <div role="alert" className="sticky top-0 z-[100] bg-red-800 p-3 text-center text-white">
            Changes unsaved. Free browser storage before closing.{" "}
            <button className="underline" onClick={retrySave}>
              Retry save
            </button>{" "}
            ·{" "}
            <button className="underline" onClick={exportJSON}>
              Download encrypted backup
            </button>
          </div>
        )}
        {children}
      </>
    );

  const creating = mode === "create" || mode === "migrate";
  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 px-6 py-10 md:grid-cols-2 md:gap-16">
      <div>
        <Brand />
        <h1 className="mt-8 text-4xl font-semibold tracking-tight sm:text-5xl">
          Your applications,
          <br />
          <span className="text-[var(--color-accent-text)]">in one place.</span>
        </h1>
        <p className="mt-5 max-w-sm text-lg text-[var(--muted)]">
          Plan college and graduate applications. Track deadlines, compare offers and pick up your essays
          where you left off.
        </p>
        <p className="mt-5 text-sm text-[var(--muted)]">Free and open source · No account required</p>
      </div>
      <form
        className="glass-surface grid gap-4 rounded-2xl p-6 sm:p-8"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            if (creating && data.get("password") !== data.get("confirm"))
              throw Error("Passphrases must match.");
            await enter(
              String(data.get("name")),
              String(data.get("password")),
              mode,
              data.get("file") as File,
            );
            setOpen(true);
          } catch (e) {
            setError(
              e instanceof DOMException || e instanceof SyntaxError
                ? "Could not open workspace. Check the passphrase, file and browser storage."
                : e instanceof Error
                  ? e.message
                  : "Could not open workspace.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="text-xl font-bold">Private workspace</h2>
        <Select
          aria-label="Workspace action"
          disabled={busy}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as typeof mode);
            setError("");
          }}
        >
          <option value="open">Unlock workspace</option>
          <option value="create">Create workspace</option>
          <option value="restore">Restore encrypted backup</option>
          {hasLegacy() && <option value="migrate">Protect previous local data</option>}
        </Select>
        {hasLegacy() && (
          <p role="alert">
            Previous unencrypted data exists. Its owner should select “Protect previous local data” before
            sharing this browser.
          </p>
        )}
        {mode === "restore" && <Input type="file" required name="file" aria-label="Encrypted backup" />}
        <FormRow label="Workspace name" htmlFor="name">
          <Input
            required
            name="name"
            id="name"
            autoComplete="off"
            placeholder="Use a nickname, visible on this device"
          />
        </FormRow>
        <FormRow label="Passphrase" htmlFor="password">
          <Input
            required
            name="password"
            id="password"
            type="password"
            minLength={12}
            autoComplete="off"
            placeholder="At least 12 characters"
          />
        </FormRow>
        {creating && (
          <FormRow label="Repeat passphrase" htmlFor="confirm">
            <Input required name="confirm" id="confirm" type="password" autoComplete="off" />
          </FormRow>
        )}
        <p className="text-sm text-[var(--muted)]">
          Work is encrypted in this browser. Keep your passphrase and download backups. There’s no password
          reset or cloud sync.
        </p>
        {error && (
          <p role="alert" className="text-[var(--color-danger-text)]">
            {error}
          </p>
        )}
        <Button variant="primary" type="submit" disabled={busy}>
          {busy
            ? "Working…"
            : creating
              ? "Create workspace"
              : mode === "restore"
                ? "Restore workspace"
                : "Unlock"}
        </Button>
        {mode === "open" && (
          <Button
            disabled={busy}
            onClick={() => {
              setMode("create");
              setError("");
            }}
          >
            Create workspace
          </Button>
        )}
      </form>
    </main>
  );
}
