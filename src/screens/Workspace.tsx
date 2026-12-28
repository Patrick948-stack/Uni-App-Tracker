import { hosted } from "@/lib/cloud";
import { useEffect, useState, type ReactNode } from "react";
import { enter, hasLegacy, lock, retrySync, retrySave, useSaveState } from "@/lib/workspace";
import { exportJSON } from "@/lib/backup";
import { Button } from "@/components/ui/Button";
import { Input, FormRow } from "@/components/ui/Field";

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
  const sync = useSaveState((s) => s.sync);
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
        {sync && sync !== "Synced" && sync !== "Syncing…" && (
          <div role="alert" className="sticky top-0 z-50 bg-amber-100 p-3 text-center text-sm text-amber-950">
            {sync === "Newer version" ? (
              "Another device saved first. Sign out and back in to load the latest version. Any unsynced edits will be kept separately on this device."
            ) : sync === "Offline" ? (
              <>
                Sync paused. Changes stay on this device.{" "}
                <button className="underline" onClick={retrySync}>
                  Retry sync
                </button>
              </>
            ) : sync === "Sync limit" ? (
              "Sync limit reached. Download a backup and reduce stored history."
            ) : (
              "Sign out and back in when online to resume sync."
            )}
          </div>
        )}
        {children}
      </>
    );

  const labels = {
    create: "Sign up",
    open: "Sign in",
    restore: "Restore backup",
    migrate: "Protect previous local data",
    link: "Sync an existing profile",
  };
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
        <p className="mt-5 text-sm text-[var(--muted)]">Free and open source · Private by design</p>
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
              throw Error("Passwords must match.");
            await enter(
              String(data.get("name")),
              String(data.get("password")),
              mode,
              data.get("file") as File,
              data.has("sync"),
              String(data.get("old") ?? ""),
            );
            setOpen(true);
          } catch (e) {
            setError(
              e instanceof DOMException || e instanceof SyntaxError
                ? "Could not open workspace. Check the password, file and browser storage."
                : e instanceof Error
                  ? e.message
                  : "Could not open workspace.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="text-xl font-bold">{labels[mode]}</h2>
        {mode === "link" && (
          <>
            <p>
              Copy this device’s saved work to a new email account using the same password. Close any other
              Quill tabs first.
            </p>
            <FormRow label="Existing profile name" htmlFor="old">
              <Input id="old" name="old" required />
            </FormRow>
          </>
        )}
        {hasLegacy() && (
          <p role="alert">
            Previous unencrypted data exists. Its owner should select “Protect previous local data” before
            sharing this browser.
          </p>
        )}
        {mode === "restore" && <Input type="file" required name="file" aria-label="Encrypted backup" />}
        <FormRow label="Email address" htmlFor="name">
          <Input
            required
            name="name"
            id="name"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            type={mode === "open" ? "text" : "email"}
            placeholder="you@example.com"
          />
        </FormRow>
        <FormRow label="Password" htmlFor="password">
          <Input
            required
            name="password"
            id="password"
            type="password"
            minLength={12}
            autoComplete={creating ? "new-password" : "current-password"}
            placeholder="At least 12 characters"
          />
        </FormRow>
        {creating && (
          <FormRow label="Confirm password" htmlFor="confirm">
            <Input
              required
              name="confirm"
              id="confirm"
              type="password"
              autoComplete={creating ? "new-password" : "current-password"}
            />
          </FormRow>
        )}
        {hosted && mode === "create" && (
          <label>
            <input type="checkbox" defaultChecked name="sync" /> Sync across devices
          </label>
        )}
        <p className="text-sm text-[var(--muted)]">
          {mode === "open"
            ? "Older profiles can use their original name on this device. "
            : hosted && (mode === "create" || mode === "link")
              ? "Email is your sign-in ID. No verification email is sent. "
              : "Saved only in this browser. "}
          {hosted && mode === "open"
            ? "Sign in with the same email and password to access synced work. "
            : ""}
          Keep your password safe. Your drafts are encrypted and passwords can’t be reset.
        </p>
        {error && (
          <p role="alert" className="text-[var(--color-danger-text)]">
            {error}
          </p>
        )}
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? "Please wait…" : labels[mode]}
        </Button>
        {(mode === "open"
          ? ["create", "restore", ...(hosted ? ["link"] : []), ...(hasLegacy() ? ["migrate"] : [])]
          : ["open"]
        ).map((key) => (
          <Button
            key={key}
            variant={key === "create" || key === "open" ? "glass" : "ghost"}
            disabled={busy}
            onClick={() => {
              setMode(key as typeof mode);
              setError("");
            }}
          >
            {labels[key as typeof mode]}
          </Button>
        ))}
      </form>
    </main>
  );
}
