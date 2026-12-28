import type { AppState } from "@/types";
import type { Revision } from "@/types/schema";

const kinds = ["universities", "essays", "tasks", "storyVault", "reusableBlocks"] as const;
export const localDate = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(
    "-",
  );
let recent: Revision | undefined;
export function checkpoint() {
  recent = undefined;
}
export function trackChanges(state: AppState, prev: AppState) {
  // Ignore whole-profile loads, resets and sample data, but track cascading deletes.
  if (state.snapshots !== prev.snapshots) checkpoint();
  if (
    (state.storyVault !== prev.storyVault && state.reusableBlocks !== prev.reusableBlocks) ||
    (state.tasks !== prev.tasks &&
      state.essays !== prev.essays &&
      state.universities.length > prev.universities.length)
  ) {
    checkpoint();
    return;
  }
  const now = new Date(),
    date = localDate(now);
  let revisions: Revision[] | undefined;
  for (const kind of kinds) {
    if (state[kind] === prev[kind]) continue;
    const old = new Map(prev[kind].map((item) => [item.id, item] as const));
    const next = new Map(state[kind].map((item) => [item.id, item] as const));
    for (const id of new Set([...old.keys(), ...next.keys()])) {
      const a = old.get(id),
        b = next.get(id),
        item = b ?? a;
      if (a === b || !item) continue;
      const before = JSON.stringify(a),
        after = JSON.stringify(b);
      if (before === after) continue;
      if (
        kind === "essays" &&
        a &&
        b &&
        JSON.stringify({ ...a, lastEdited: null }) === JSON.stringify({ ...b, lastEdited: null })
      )
        continue;
      revisions ??= [...(state.meta.revisions ?? [])];
      const last = revisions[0];
      const group =
        last &&
        last === recent &&
        last.date === date &&
        last.kind === kind &&
        last.id === id &&
        before &&
        after &&
        last.before &&
        last.after &&
        now.getTime() - Date.parse(last.at) < 60000;
      if (group) revisions.shift();
      recent = {
        kind,
        id,
        label: ("name" in item ? item.name : item.title) || "Untitled",
        date,
        at: group ? last.at : now.toISOString(),
        before: group ? last.before : before,
        after,
      };
      revisions.unshift(recent);
    }
  }
  if (!revisions) return;
  let size = 0;
  const workDays = state.meta.workDays ?? [];
  return {
    ...state.meta,
    workDays: workDays.includes(date) ? workDays : [...workDays, date],
    revisions: revisions.slice(0, 100).filter((r) => {
      const length = (r.before?.length ?? 0) + (r.after?.length ?? 0);
      if (length > 350000) return false;
      size += length;
      return size <= 350000;
    }),
  };
}
