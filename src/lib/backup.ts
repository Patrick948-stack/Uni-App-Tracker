import { backupContents, recoveryContents } from "./workspace";
import { appStateSchema } from "@/types/schema";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToastStore";

export async function exportJSON() {
  await downloadBackup();
}
export async function exportRecovery(code: string) {
  await downloadBackup(code);
}
async function downloadBackup(code?: string) {
  let payload: string;
  try {
    payload = code ? await recoveryContents(code) : await backupContents();
  } catch {
    toast("Could not encrypt this backup. Please try again.", "error");
    return;
  }
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `quill-${code ? "recovery" : "backup"}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast("Encrypted backup downloaded.", "success");
}

export function importJSONFile(file: File | undefined | null) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = appStateSchema.parse(JSON.parse(String(reader.result)));
      const { universities, tasks, essays } = parsed;
      if (
        !window.confirm(
          `Replace all local data with this backup?

${universities.length} schools · ${tasks.length} tasks · ${essays.length} essays

Export first if you want to keep the current data.`,
        )
      )
        return;
      const ok = useAppStore.getState().importState(parsed);
      if (!ok) throw new Error("Invalid shape");
      toast("Import complete.", "success");
    } catch {
      toast("Import failed. Make sure it's a valid backup JSON.", "error");
    }
  };
  reader.onerror = () => toast("Could not read the backup file.", "error");
  reader.readAsText(file);
}
