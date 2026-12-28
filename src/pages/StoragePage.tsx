import { useRef, useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToastStore";
import { exportJSON, importJSONFile } from "@/lib/backup";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Modal } from "@/components/ui/Modal";

export function StoragePage() {
  const autoSnapshot = useAppStore((s) => s.meta.autoSnapshot);
  const copies = useAppStore((s) => s.dailySnapshots).filter((d) => d.contents);
  const resetAll = useAppStore((s) => s.resetAll);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="grid gap-3.5">
      <div className="grid gap-1.5">
        <h1 className="text-[1.25rem] font-bold tracking-tight">Backup & Storage</h1>
        <p className="text-[var(--muted)]">
          Restore encrypted backups from Sign in using a different email address for a separate local copy.
        </p>
      </div>

      <div className="grid gap-3.5 @xl:grid-cols-2">
        <GlassCard>
          <h2 className="text-[1.05rem] font-bold">Backup</h2>
          <p className="mt-1 text-[var(--muted)]">
            Downloads include all drafts. Keep the password separately. Only use legacy import for older,
            unencrypted JSON files.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={exportJSON}>
              Download encrypted backup
            </Button>
            <Button onClick={() => fileInputRef.current?.click()}>Import legacy JSON</Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                importJSONFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="text-[1.05rem] font-bold">Reset</h2>
          <p className="mt-1 text-[var(--muted)]">
            Clears this workspace and its recovery copies. Other workspaces are unaffected.
          </p>
          <Button variant="danger" className="mt-3" onClick={() => setConfirmOpen(true)}>
            Reset this workspace
          </Button>
        </GlassCard>
      </div>

      <GlassCard>
        <h2 className="text-[1.05rem] font-bold">Auto-snapshot (optional)</h2>
        <div className="mt-3">
          <Switch
            id="toggle-autosnapshot"
            checked={autoSnapshot}
            onChange={(checked) => {
              useAppStore.setState((s) => ({ meta: { ...s.meta, autoSnapshot: checked } }));
              if (checked) useAppStore.getState().maybeDailySnapshot();
              toast(checked ? "Daily auto-snapshot enabled." : "Daily auto-snapshot disabled.");
            }}
            label="Daily auto-snapshot"
          />
        </div>
        <p className="mt-2.5 text-[0.85rem] text-[var(--tiny)]">
          Save a copy when enabled and on the first sign-in each day (UTC). The last three copies stay inside
          this workspace, including older drafts you may have deleted. Download a separate encrypted backup
          before clearing browser data.
        </p>
        {copies.map((copy) => (
          <div key={copy.id} className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <time>{new Date(copy.createdAt).toLocaleString()}</time>
            <Button
              size="sm"
              onClick={() => {
                if (
                  !confirm(
                    "Replace current work with this copy? Download a backup first to preserve recent edits.",
                  )
                )
                  return;
                try {
                  const data = JSON.parse(copy.contents!);
                  if (
                    !useAppStore
                      .getState()
                      .importState({
                        ...data,
                        meta: {
                          ...data.meta,
                          workDays: useAppStore.getState().meta.workDays,
                          revisions: useAppStore.getState().meta.revisions,
                        },
                        dailySnapshots: copies,
                      })
                  )
                    throw Error();
                  toast("Recovery copy restored.", "success");
                } catch {
                  toast("Invalid recovery copy.", "error");
                }
              }}
            >
              Restore copy
            </Button>
          </div>
        ))}
        {copies.length > 0 && (
          <Button
            className="mt-3"
            onClick={() => {
              if (confirm("Delete all recovery copies?")) useAppStore.setState({ dailySnapshots: [] });
            }}
          >
            Clear recovery copies
          </Button>
        )}
      </GlassCard>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Reset this workspace?"
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetAll();
                setConfirmOpen(false);
                toast("Data reset.", "success");
              }}
            >
              Reset
            </Button>
          </>
        }
      >
        <p className="text-[var(--muted)]">
          This will clear this profile, including recovery copies, on all synced devices.
        </p>
      </Modal>
    </div>
  );
}
