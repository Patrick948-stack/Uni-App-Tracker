import { PIPELINE_STAGES } from "@/types";
import type { University } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import { formatDate } from "@/lib/dates";

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div aria-hidden className="mt-1.5 h-2 rounded-full bg-blue-500/15">
      <div
        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
        style={{ width: max ? (value / max) * 100 + "%" : "0%" }}
      />
    </div>
  );
}

export function PipelineChart({ universities }: { universities: University[] }) {
  const counts = new Map<string, number>();
  for (const school of universities)
    counts.set(school.pipelineStage, (counts.get(school.pipelineStage) ?? 0) + 1);
  return (
    <ul className="grid gap-2">
      {PIPELINE_STAGES.filter((stage) => counts.has(stage)).map((stage) => (
        <li key={stage}>
          <div className="flex justify-between gap-1 text-sm">
            <span>{stage}</span>
            <span className="font-semibold">{counts.get(stage)}</span>
          </div>
          <Bar value={counts.get(stage)!} max={universities.length} />
        </li>
      ))}
      {!universities.length && <li>Add a school to start tracking.</li>}
    </ul>
  );
}

export function ProgressHistory() {
  const log = useAppStore((s) => s.meta.progress);
  if (!log?.length) return null;
  return (
    <details>
      <summary className="cursor-pointer font-semibold">Task completion history</summary>
      <p className="text-sm text-[var(--muted)] my-3">
        Last saved totals across all schools on up to 14 active days. Dates use UTC.
      </p>
      <ol className="grid gap-3">
        {log
          .slice()
          .reverse()
          .map((day) => (
            <li key={day.date}>
              <div className="flex justify-between text-sm">
                <time dateTime={day.date}>{formatDate(day.date)}</time>
                <span>
                  {day.done} of {day.total} done
                </span>
              </div>
              <Bar value={day.done} max={day.total} />
            </li>
          ))}
      </ol>
    </details>
  );
}
