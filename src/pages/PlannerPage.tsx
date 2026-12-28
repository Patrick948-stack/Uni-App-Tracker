import { applicationLabel } from "@/lib/program";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Download } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useUIStore } from "@/store/useUIStore";
import { useSearchStore } from "@/store/useSearchStore";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { Meter } from "@/components/ui/Meter";
import { formatDate, formatDaysUntil } from "@/lib/dates";
import { agenda, calendar, netCost, schoolsCSV, tasksCSV } from "@/lib/planner";
import { isValidUrl } from "@/lib/url";
import { uid } from "@/lib/id";
import type { University } from "@/types";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
type Letter = NonNullable<University["letters"]>[number];

function Milestones({ school }: { school: University }) {
  const update = useAppStore((s) => s.updateUniversity);
  const patch = (changes: Partial<University>) => update(school.id, changes);
  const letters = school.letters ?? [];
  const change = (id: string, data: Partial<Letter>) =>
    patch({ letters: letters.map((r) => (r.id === id ? { ...r, ...data } : r)) });
  return (
    <div className="grid gap-4 @3xl:grid-cols-2">
      <GlassCard>
        <h2 className="font-bold text-lg">Recommendation letters</h2>
        <form
          className="flex gap-2 my-4"
          onSubmit={(event) => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("person")).trim();
            if (!name) return;
            patch({
              letters: [
                ...letters,
                { id: uid(), name, due: school.deadline, follow: "", status: "Requested" },
              ],
            });
            event.currentTarget.reset();
          }}
        >
          <Input
            required
            name="person"
            aria-label="Recommender"
            placeholder="Recommender name"
            className="min-w-0"
          />
          <Button type="submit" variant="primary">
            Add
          </Button>
        </form>
        {!letters.length && <p>Enter a name to track a request and set a follow-up date.</p>}
        {letters.map((r) => (
          <fieldset key={r.id} className="grid gap-3 mb-4 min-w-0 border-t border-[var(--glass-border)]">
            <legend className="py-2 pr-3 font-semibold">{r.name}</legend>
            <Select
              aria-label={"Response from " + r.name}
              value={r.status}
              onChange={(e) => change(r.id, { status: e.target.value as Letter["status"] })}
            >
              {["Requested", "Agreed", "Submitted", "Declined"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </Select>
            <div className="grid gap-2 @xl:grid-cols-2">
              <label>
                Letter due
                <Input type="date" value={r.due} onChange={(e) => change(r.id, { due: e.target.value })} />
              </label>
              <label>
                Follow up
                <Input
                  type="date"
                  value={r.follow}
                  onChange={(e) => change(r.id, { follow: e.target.value })}
                />
              </label>
            </div>
            <Button
              size="sm"
              onClick={() => {
                if (confirm("Remove this recommendation request?"))
                  patch({ letters: letters.filter((x) => x.id !== r.id) });
              }}
            >
              Remove request
            </Button>
          </fieldset>
        ))}
      </GlassCard>
      <GlassCard className="grid content-start gap-3">
        <h2 className="font-bold text-lg">Interview & decision</h2>
        <label>
          Interview date
          <Input
            type="date"
            value={school.interview ?? ""}
            onChange={(e) => patch({ interview: e.target.value })}
          />
        </label>
        <label>
          Preparation notes
          <Textarea
            placeholder="Interviewer, meeting time and questions to ask"
            value={school.interviewNotes ?? ""}
            onChange={(e) => patch({ interviewNotes: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={school.interviewDone ?? false}
            onChange={(e) => patch({ interviewDone: e.target.checked })}
          />{" "}
          Interview complete
        </label>
        <label>
          Expected decision
          <Input
            type="date"
            value={school.decision ?? ""}
            onChange={(e) => patch({ decision: e.target.value })}
          />
        </label>
      </GlassCard>
    </div>
  );
}

function Offer({ school }: { school: University }) {
  const update = useAppStore((s) => s.updateUniversity);
  const tasks = useAppStore((s) => s.tasks).filter((t) => t.universityId === school.id);
  const total = tasks.length + school.submissionChecklist.length;
  const done =
    tasks.filter((t) => t.status === "done").length + school.submissionChecklist.filter((c) => c.done).length;
  const net = netCost(school);
  return (
    <GlassCard className="grid gap-4 content-start">
      <h2 className="font-bold text-lg">{applicationLabel(school)}</h2>
      <Meter
        value={done}
        max={total}
        label={
          total ? `${done} of ${total} tasks and checklist items done` : "No tasks or checklist items yet"
        }
      />
      {(["annualCost", "grants"] as const).map((field) => (
        <label key={field}>
          {field === "annualCost" ? "Annual cost" : "Grants and scholarships"}
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Unknown"
            value={school[field] ?? ""}
            onChange={(e) =>
              update(school.id, {
                [field]: e.target.value === "" ? undefined : Math.max(0, e.target.valueAsNumber),
              })
            }
          />
        </label>
      ))}
      <div className="rounded-xl bg-[var(--glass-bg-2)] p-4">
        <p className="text-sm text-[var(--muted)]">Estimated annual net cost</p>
        <p className="text-xl font-bold text-[var(--color-accent-text)]">
          {net === null ? "Enter both amounts" : currency.format(net)}
        </p>
      </div>
      {school.graduate && (
        <>
          <label>
            Annual stipend (USD)
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Unknown"
              value={school.graduate.stipend ?? ""}
              onChange={(e) =>
                update(school.id, {
                  graduate: {
                    ...school.graduate!,
                    stipend: e.target.value === "" ? undefined : Math.max(0, e.target.valueAsNumber),
                  },
                })
              }
            />
          </label>
          <p className="text-sm text-[var(--muted)]">
            Include tuition waivers in grants. Stipends appear separately and do not reduce net cost.
          </p>
        </>
      )}
      {school.links.npc.trim() && isValidUrl(school.links.npc) && (
        <a className="underline" href={school.links.npc} target="_blank" rel="noreferrer">
          Net price calculator ↗
        </a>
      )}
    </GlassCard>
  );
}

export default function PlannerPage() {
  const schools = useAppStore((s) => s.universities);
  const tasks = useAppStore((s) => s.tasks);
  const toggle = useAppStore((s) => s.toggleTaskDone);
  const select = useUIStore((s) => s.setSelectedUniversityId);
  const query = useSearchStore((s) => s.query.trim().toLowerCase());
  const navigate = useNavigate();
  const [view, setView] = useState("Agenda");
  const [period, setPeriod] = useState("all");
  const [id, setId] = useState("");
  const school = schools.find((u) => u.id === id);
  const rows = useMemo(() => agenda(schools, tasks), [schools, tasks]);
  const matches = rows.filter(
    (r) =>
      (!id || r.schoolId === id) &&
      (r.title + " " + r.school).toLowerCase().includes(query) &&
      (period === "all" || (period === "late" ? r.days < 0 : r.days >= 0 && r.days < 7)),
  );
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Planner</h1>
        <Select
          className="max-w-64"
          aria-label="Planner school"
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">All schools</option>
          {schools.map((u) => (
            <option key={u.id} value={u.id}>
              {applicationLabel(u)}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex gap-2 flex-wrap">
        {["Agenda", "Letters & interviews", "Compare costs"].map((v) => (
          <Button
            key={v}
            aria-pressed={view === v}
            variant={view === v ? "primary" : "glass"}
            onClick={() => setView(v)}
          >
            {v}
          </Button>
        ))}
      </div>
      {view === "Agenda" && (
        <GlassCard>
          <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
            <h2 className="font-bold flex items-center gap-2">
              <CalendarDays size={19} /> Dated items ({matches.length})
            </h2>
            <Select
              className="max-w-48"
              aria-label="Deadline range"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="all">All dates</option>
              <option value="late">Overdue</option>
              <option value="week">Next 7 days</option>
            </Select>
          </div>
          {!matches.length && (
            <p className="py-4 text-[var(--muted)]">
              No matching dates. Try all dates, clear search or add a due date in Tasks.
            </p>
          )}
          <ul className="divide-y divide-[var(--glass-border)]">
            {matches.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{r.title}</p>
                  {r.school && (
                    <button
                      className="text-sm text-[var(--color-accent-text)] hover:underline"
                      onClick={() => {
                        select(r.schoolId);
                        navigate("/universities");
                      }}
                    >
                      {r.school}
                    </button>
                  )}
                </div>
                <div className="text-right text-sm">
                  <p className={r.days < 0 ? "text-[var(--color-danger-text)] font-bold" : "font-semibold"}>
                    {formatDaysUntil(r.days)}
                  </p>
                  <time className="text-[var(--muted)]" dateTime={r.date}>
                    {formatDate(r.date)}
                  </time>
                </div>
                {r.task && (
                  <Button size="sm" onClick={() => toggle(r.task!)}>
                    Done
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Button className="mt-4" disabled={!matches.length} onClick={() => calendar(matches)}>
            <Download size={16} /> Calendar (.ics)
          </Button>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Downloads the visible dates as a one-time copy, including titles and names. Keep it private.
          </p>
        </GlassCard>
      )}
      {view === "Letters & interviews" &&
        (school ? (
          <Milestones key={school.id} school={school} />
        ) : (
          <GlassCard>
            Select a school above to track recommendation requests, interviews and decisions.
          </GlassCard>
        ))}
      {view === "Compare costs" && (
        <>
          <p>Use annual amounts in USD. Exclude loans and work-study from grants. Enter 0 for no aid.</p>
          <div className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {schools
              .filter((u) => (!id || u.id === id) && applicationLabel(u).toLowerCase().includes(query))
              .map((u) => (
                <Offer key={u.id} school={u} />
              ))}
          </div>
        </>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Spreadsheet exports</summary>
        <p className="my-3">
          All schools or tasks, regardless of filters. Unencrypted files exclude notes, essays and login
          hints.
        </p>
        <div className="flex gap-2">
          <Button onClick={() => schoolsCSV(schools)}>Schools CSV</Button>
          <Button onClick={() => tasksCSV(schools, tasks)}>Tasks CSV</Button>
        </div>
      </details>
    </div>
  );
}
