import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToastStore";
import { checkpoint, localDate } from "@/lib/history";
import { cleanEssay } from "@/lib/richText";
import { appStateSchema, type Revision } from "@/types/schema";

const names = {
  essays: "Essay",
  universities: "Application",
  tasks: "Task",
  storyVault: "Story",
  reusableBlocks: "Reusable block",
};

function restore({ kind, id }: Revision, raw: string) {
  const state = useAppStore.getState();
  try {
    const item = JSON.parse(raw);
    if (item.id !== id) throw Error();
    const current = state[kind].find((x) => x.id === id);
    if (current && JSON.stringify(current).length + raw.length > 350000)
      return toast("Save a backup first. This version is too large to restore safely.", "error");
    const rows = current ? state[kind].map((x) => (x.id === id ? item : x)) : [...state[kind], item];
    const parsed = appStateSchema.parse({ ...state, [kind]: rows });
    const restored = parsed[kind].find((x) => x.id === id)!;
    if (
      "universityId" in restored &&
      restored.universityId &&
      !state.universities.some((u) => u.id === restored.universityId)
    )
      return toast("Restore the associated application first.", "error");
    if (!confirm("Restore this version? Any current version will be kept in History.")) return;
    checkpoint();
    useAppStore.setState({ [kind]: parsed[kind] });
    checkpoint();
    toast("Version restored.", "success");
  } catch {
    toast("This version could not be restored.", "error");
  }
}

function Preview({ entry }: { entry: Revision }) {
  try {
    const a = JSON.parse(entry.before ?? "{}"),
      b = JSON.parse(entry.after ?? "{}");
    const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
      (k) => k !== "id" && k !== "lastEdited" && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
    );
    return (
      <div className="grid gap-3 pt-4">
        {(["before", "after"] as const).map((side) => {
          const raw = entry[side];
          if (!raw) return null;
          const data = side === "before" ? a : b;
          return (
            <section key={side} className="rounded-xl border border-[var(--glass-border)] p-3">
              <h3 className="font-semibold">{side === "before" ? "Before" : "After"}</h3>
              {fields.map((k) => (
                <div className="my-2 text-sm" key={k}>
                  <div className="mb-1 font-semibold capitalize text-[var(--muted)]">
                    {k === "bodyHtml" ? "Draft" : k.replace(/([A-Z])/g, " $1")}
                  </div>
                  {k === "bodyHtml" ? (
                    <div dangerouslySetInnerHTML={{ __html: cleanEssay(String(data[k] ?? "")) }} />
                  ) : (
                    <div className="whitespace-pre-wrap">
                      {typeof data[k] === "object"
                        ? JSON.stringify(data[k], null, 2)
                        : String(data[k] ?? "—")}
                    </div>
                  )}
                </div>
              ))}
              <Button size="sm" onClick={() => restore(entry, raw)}>
                Restore {side === "before" ? "previous" : "saved"} version
              </Button>
            </section>
          );
        })}
      </div>
    );
  } catch {
    return <p>Preview unavailable.</p>;
  }
}

export default function HistoryPage() {
  const { workDays = [], revisions = [] } = useAppStore((s) => s.meta);
  const [params] = useSearchParams(),
    essay = params.get("essay");
  const [month, setMonth] = useState(() => new Date());
  const [day, setDay] = useState("");
  const y = month.getFullYear(),
    m = month.getMonth(),
    today = localDate(new Date());
  const days = new Set(workDays),
    monthKey = localDate(month).slice(0, 7);
  const count = workDays.filter((d) => d.startsWith(monthKey)).length;
  const entries = revisions.filter(
    (r) => (!day || r.date === day) && (!essay || (r.kind === "essays" && r.id === essay)),
  );
  function move(n: number) {
    setMonth(new Date(y, m + n, 1));
    setDay("");
  }
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">History</h1>
        <p className="text-sm text-[var(--muted)]">
          You’ve worked on applications for {days.size} {days.size === 1 ? "day" : "days"}. Opening Quill alone
          doesn’t count.
        </p>
      </div>
      <div className="grid items-start gap-4 @3xl:grid-cols-[320px_minmax(0,1fr)]">
        <GlassCard hover={false}>
          <div className="flex items-center justify-between">
            <Button size="icon" aria-label="Previous month" onClick={() => move(-1)}>
              <ChevronLeft />
            </Button>
            <h2 className="font-bold">
              {month.toLocaleDateString("en", { month: "long", year: "numeric" })}
            </h2>
            <Button size="icon" aria-label="Next month" onClick={() => move(1)}>
              <ChevronRight />
            </Button>
          </div>
          <div className="my-4 grid grid-cols-7 gap-y-1 text-center text-sm">
            {"SMTWTFS".split("").map((c, i) => (
              <span key={i} className="pb-2 text-xs text-[var(--muted)]">
                {c}
              </span>
            ))}
            {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
              const d = new Date(y, m, i + 1),
                key = localDate(d),
                worked = days.has(key);
              return (
                <button
                  key={key}
                  style={i === 0 ? { gridColumnStart: d.getDay() + 1 } : undefined}
                  disabled={!worked}
                  aria-label={
                    d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) +
                    (worked ? ", work recorded" : "")
                  }
                  aria-pressed={day === key}
                  onClick={() => setDay(day === key ? "" : key)}
                  className={
                    "mx-auto grid h-8 w-full max-w-8 place-content-center rounded-full " +
                    (worked ? "cursor-pointer bg-blue-700 font-bold text-white hover:bg-violet-700 " : "") +
                    (day === key
                      ? "ring-2 ring-violet-500 ring-offset-2"
                      : key === today
                        ? "border border-current"
                        : "")
                  }
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p className="text-center text-sm font-semibold">
            {count} active {count === 1 ? "day" : "days"} this month
          </p>
          <p className="mt-2 text-center text-xs text-[var(--muted)]">
            Select a highlighted day to filter versions.
          </p>
        </GlassCard>
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">
              {essay ? "Essay versions" : "Recent changes"} {day}
            </h2>
            {day && (
              <Button size="sm" onClick={() => setDay("")}>
                All dates
              </Button>
            )}
            {essay && (
              <Link className="underline" to="/history">
                All items
              </Link>
            )}
          </div>
          {!entries.length && (
            <GlassCard>
              No versions here yet. Edit an essay, application, task or story to record your work.
            </GlassCard>
          )}
          {entries.map((r, i) => (
            <details
              key={r.id + r.at + i}
              className="glass-surface min-w-0 rounded-2xl p-4 [overflow-wrap:anywhere]"
            >
              <summary className="cursor-pointer text-sm">
                <strong>{r.label}</strong>
                <span className="mt-1 block text-xs text-[var(--muted)]">
                  {names[r.kind]} · {!r.before ? "Created" : !r.after ? "Deleted" : "Edited"} · {r.date} ·{" "}
                  {new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </summary>
              <Preview entry={r} />
            </details>
          ))}
          <p className="text-sm text-[var(--muted)]">
            Edits within a minute are grouped. Up to 100 recent versions fit within the history limit of
            350,000 characters, including deleted items. Work dates stay until cleared.
          </p>
          {!!days.size && (
            <Button
              className="justify-self-start"
              size="sm"
              onClick={() => {
                if (
                  confirm(
                    "Clear all work dates and version history? Drafts, snapshots and separate backups will stay.",
                  )
                )
                  useAppStore.setState((s) => ({ meta: { ...s.meta, workDays: [], revisions: [] } }));
              }}
            >
              Clear history
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
