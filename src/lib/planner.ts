import { applicationLabel } from "@/lib/program";
import { daysUntil } from "./dates";
import type { Task, University } from "@/types";

export function applying(u: University) {
  return (
    u.status !== "Submitted" &&
    !["Submitted", "Waiting decision", "Accepted", "Waitlisted", "Rejected"].includes(u.pipelineStage)
  );
}

export function netCost(u: University) {
  return u.annualCost == null || u.grants == null ? null : Math.max(0, u.annualCost - u.grants);
}

export function agenda(schools: University[], tasks: Task[]) {
  const names = new Map(schools.map((u) => [u.id, applicationLabel(u)]));
  const rows: {
    id: string;
    date: string;
    title: string;
    school: string;
    schoolId: string;
    days: number;
    task?: string;
  }[] = [];
  function add(id: string, date: string | undefined, title: string, schoolId: string, task?: string) {
    const days = daysUntil(date);
    if (days === null || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    rows.push({ id, date, title, school: names.get(schoolId) ?? "", schoolId, days, task });
  }
  for (const u of schools) {
    if (!u.graduate?.fundingDone)
      add("funding-" + u.id, u.graduate?.fundingDate, "Funding application", u.id);
    add("faculty-" + u.id, u.graduate?.contactDate, "Faculty follow-up", u.id);
    if (applying(u)) add("apply-" + u.id, u.deadline, `Application ${u.round}`.trim(), u.id);
    if (!u.interviewDone) add("interview-" + u.id, u.interview, "Interview", u.id);
    if (!["Accepted", "Rejected", "Waitlisted"].includes(u.pipelineStage))
      add("decision-" + u.id, u.decision, "Decision release", u.id);
    for (const r of u.letters ?? []) {
      if (r.status === "Submitted" || r.status === "Declined") continue;
      add("letter-" + r.id, r.due, "Letter · " + r.name, u.id);
      add("follow-" + r.id, r.follow, "Follow up · " + r.name, u.id);
    }
  }
  for (const t of tasks)
    if (t.status === "todo") add("task-" + t.id, t.dueDate, t.title, t.universityId, t.id);
  return rows.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
}

function download(name: string, type: string, contents: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contents], { type }));
  a.download = "quill-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function spreadsheet(name: string, rows: unknown[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value ?? "").replaceAll('"', '""');
          return '"' + (/^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" : "") + text + '"';
        })
        .join(","),
    )
    .join("\r\n");
  download(name + ".csv", "text/csv;charset=utf-8", "\uFEFF" + csv);
}

export function schoolsCSV(schools: University[]) {
  spreadsheet("schools", [
    [
      "School",
      "Round",
      "Deadline",
      "Stage",
      "Annual cost USD",
      "Grants USD",
      "Net USD",
      "Stipend USD",
      "Funding deadline",
    ],
    ...schools.map((u) => [
      applicationLabel(u),
      u.round,
      u.deadline,
      u.pipelineStage,
      u.annualCost,
      u.grants,
      netCost(u),
      u.graduate?.stipend,
      u.graduate?.fundingDate,
    ]),
  ]);
}

export function tasksCSV(schools: University[], tasks: Task[]) {
  const names = new Map(schools.map((u) => [u.id, applicationLabel(u)]));
  spreadsheet("tasks", [
    ["Task", "School", "Due", "Priority", "Status"],
    ...tasks.map((t) => [t.title, names.get(t.universityId), t.dueDate, t.priority, t.status]),
  ]);
}

// RFC 5545 uses octets for the line limit. Never split a Unicode character.
function fold(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0,
    result = "";
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

export function calendar(rows: ReturnType<typeof agenda>) {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quill//Planner//EN"];
  for (const row of rows) {
    const title = [row.title, row.school]
      .filter(Boolean)
      .join(" — ")
      .replace(/[\\,;]/g, "\\$&")
      .replace(/\r\n?|\n/g, "\\n");
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + encodeURIComponent(row.id) + "@quill.local",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + row.date.replaceAll("-", ""),
      "SUMMARY:" + title,
      "END:VEVENT",
    );
  }
  download(
    "agenda.ics",
    "text/calendar;charset=utf-8",
    [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n"),
  );
}
