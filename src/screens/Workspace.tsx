import { hosted, sendCode } from "@/lib/cloud";
import { useEffect, useState, type ReactNode } from "react";
import { resetPassword, enter, hasLegacy, lock, retrySync, retrySave, useSaveState } from "@/lib/workspace";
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

function CodeField() {
  return (
    <FormRow label="Verification code" htmlFor="code">
      <Input
        id="code"
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        placeholder="6-digit code"
        required
      />
    </FormRow>
  );
}
export function Workspace({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Parameters<typeof enter>[2] | "reset">("open");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);
  const [sent, setSent] = useState("");
  const [syncNew, setSyncNew] = useState(true);
  const [notice, setNotice] = useState("");
  const enroll = useSaveState((s) => s.enroll);
  useEffect(() => {
    if (hosted)
      fetch("/api/sync", { cache: "no-store" })
        .then((r) => r.json())
        .then((config) => setAvailable(config.recovery === true))
        .catch(() => {});
  }, []);
  async function send(address: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await sendCode(address);
      setSent(address);
      setNotice(
        "Look for “Passwordless login!” in your inbox or spam folder. Enter the six-digit code here within 3 minutes. Never share it.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send a code.");
    } finally {
      setBusy(false);
    }
  }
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
        {available && enroll && (
          <form
            className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-3 p-4 text-sm"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!sent) return send(enroll.email);
              setBusy(true);
              setError("");
              try {
                await enroll.verify(String(new FormData(e.currentTarget).get("code")));
                setNotice("Email verified. Password recovery is enabled.");
                setSent("");
              } catch (e) {
                setError(e instanceof Error ? e.message : "Verification failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <span className="max-w-lg">
              Verify {enroll.email} to recover synced essays if you forget your password. This lets Quill’s
              server unlock synced work after email verification.
            </span>
            {sent && <CodeField />}
            <Button disabled={busy} type="submit" variant="primary">
              {sent ? "Confirm code" : "Verify email"}
            </Button>
            {sent && (
              <Button disabled={busy} onClick={() => send(enroll.email)}>
                Resend code
              </Button>
            )}
            {error && <span role="alert">{error}</span>}
          </form>
        )}
        {notice && (
          <div role="status" className="p-2 text-center text-sm">
            {notice}{" "}
            <button className="underline" onClick={() => setNotice("")}>
              Dismiss
            </button>
          </div>
        )}
        {children}
      </>
    );

  const labels = {
    reset: "Forgot password?",
    create: "Sign up",
    open: "Sign in",
    restore: "Restore backup",
    migrate: "Protect previous local data",
    link: "Sync an existing profile",
  };
  const creating = mode === "create" || mode === "migrate" || mode === "reset";
  const verify = available && (mode === "reset" || mode === "link" || (mode === "create" && syncNew));
  const asking = verify && !sent;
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
        key={mode}
        className="glass-surface grid gap-4 rounded-2xl p-6 sm:p-8"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            const email = String(data.get("name")).trim().toLowerCase();
            if (asking) return await send(email);
            if (verify && sent !== email) throw Error("Request a code for this address first.");
            if (creating && data.get("password") !== data.get("confirm"))
              throw Error("Passwords must match.");
            if (mode === "reset") {
              if (!available) return;
              await resetPassword(email, String(data.get("password")), String(data.get("code")));
              setMode("open");
              setSent("");
              setNotice("Password updated. Sign in with your new password to open your synced work.");
              return;
            }
            await enter(
              String(data.get("name")),
              String(data.get("password")),
              mode,
              data.get("file") as File,
              data.has("sync"),
              String(data.get("old") ?? ""),
              verify ? String(data.get("code")) : "",
            );
            setSent("");
            setNotice("");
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
        {mode === "reset" && available && (
          <p className="text-sm text-[var(--muted)]">
            Recover a verified account using your email. Resetting your password signs out other sessions.
            Only synced work can be recovered. Older backup files still need their original password.
          </p>
        )}
        {mode === "reset" && (
          <>
            {!available && (
              <p>
                Email reset is unavailable on this site. If you’re signed in elsewhere, open Backup there and
                create a recovery backup before signing out.
              </p>
            )}
            <p className="text-sm">
              Have an offline recovery file? Use its code as the password for a separate local copy.
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                setMode("restore");
                setNotice("");
                setSent("");
                setError("");
              }}
            >
              Use recovery file
            </Button>
          </>
        )}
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
        {(mode !== "reset" || available) && (
          <>
            {hasLegacy() && (
              <p role="alert">
                Previous unencrypted data exists. Its owner should select “Protect previous local data” before
                sharing this browser.
              </p>
            )}
            {mode === "restore" && (
              <>
                <p className="text-sm">
                  Choose a new local email identifier and enter the original backup password or the recovery
                  file’s code. This creates a local copy.
                </p>
                <Input type="file" required name="file" aria-label="Encrypted backup" />
              </>
            )}
            <FormRow label="Email address" htmlFor="name">
              <Input
                required
                name="name"
                id="name"
                autoComplete="username"
                readOnly={!!sent || busy}
                inputMode="email"
                autoCapitalize="none"
                type={mode === "open" ? "text" : "email"}
                placeholder="you@example.com"
              />
            </FormRow>
            {notice && (
              <p className="text-sm" role="status">
                {notice}
              </p>
            )}
            {sent && (
              <>
                <CodeField />
                <div className="flex gap-4 text-sm">
                  <button type="button" className="underline" disabled={busy} onClick={() => send(sent)}>
                    Resend code
                  </button>
                  <button
                    type="button"
                    className="underline"
                    disabled={busy}
                    onClick={() => {
                      setSent("");
                      setError("");
                      setNotice("");
                    }}
                  >
                    Change email
                  </button>
                </div>
              </>
            )}
            {!asking && (
              <FormRow label={mode === "reset" ? "New password" : "Password"} htmlFor="password">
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
            )}
            {!asking && creating && (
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
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={syncNew}
                  onChange={(e) => {
                    setSyncNew(e.target.checked);
                    setSent("");
                    setNotice("");
                    setError("");
                  }}
                  name="sync"
                />{" "}
                Sync across devices
              </label>
            )}
            <p className="text-sm text-[var(--muted)]">
              {mode === "open"
                ? "Sign in with your email or use an older profile name on the original device."
                : mode === "reset"
                  ? ""
                  : verify
                    ? "Quill will send a code via Descope. Verification lets Quill’s server unlock synced work during password recovery."
                    : hosted && (mode === "link" || (mode === "create" && syncNew))
                      ? "Email recovery isn’t available right now. Keep your password and backups safe."
                      : "Saved only in this browser. Local profiles can’t use email recovery."}
            </p>
            {error && (
              <p role="alert" className="text-[var(--color-danger-text)]">
                {error}
              </p>
            )}
            <Button variant="primary" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : asking
                  ? "Send verification code"
                  : mode === "reset"
                    ? "Reset password"
                    : labels[mode]}
            </Button>
          </>
        )}
        {(mode === "open"
          ? ["reset", "create", "restore", ...(hosted ? ["link"] : []), ...(hasLegacy() ? ["migrate"] : [])]
          : ["open"]
        ).map((key) => (
          <Button
            key={key}
            variant={key === "create" || key === "open" ? "glass" : "ghost"}
            disabled={busy}
            onClick={() => {
              setSent("");
              setNotice("");
              setSyncNew(true);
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
