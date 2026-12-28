import { Input, Select, Textarea } from "@/components/ui/Field";
import type { GraduateProgram, University } from "@/types";
import { useAppStore } from "@/store/useAppStore";

export function ProgramFields({
  value,
  onChange,
  edit = false,
}: {
  value?: GraduateProgram;
  onChange: (g: GraduateProgram | undefined) => void;
  edit?: boolean;
}) {
  return (
    <>
      {!edit && (
        <label>
          Application type
          <Select
            value={value ? "graduate" : "undergraduate"}
            onChange={(e) =>
              onChange(e.target.value === "graduate" ? { degree: "MS", program: "", term: "" } : undefined)
            }
          >
            <option value="undergraduate">Undergraduate / transfer</option>
            <option value="graduate">Graduate / professional</option>
          </Select>
        </label>
      )}
      {value && (
        <div className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Degree
              <Select value={value.degree} onChange={(e) => onChange({ ...value, degree: e.target.value })}>
                {[
                  "MS",
                  "MA",
                  "MBA",
                  "MEng",
                  "MPH",
                  "MFA",
                  "MPP",
                  "PhD",
                  "EdD",
                  "JD",
                  "MD",
                  "Other master's",
                  "Other doctorate",
                  "Certificate",
                  "Other professional",
                ].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </label>
            <label>
              Entry term
              <Input
                placeholder="Fall 2027"
                value={value.term}
                onChange={(e) => onChange({ ...value, term: e.target.value })}
              />
            </label>
          </div>
          <label>
            Program name
            <Input
              required
              placeholder="e.g. Computer Science"
              value={value.program}
              onChange={(e) => onChange({ ...value, program: e.target.value })}
            />
          </label>
          {!edit && (
            <p className="text-sm text-[var(--muted)]">
              Add each program separately. Customize its suggested checklist in Tracking. Open its profile for
              funding and faculty contacts.
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function ProgramDetails({ school }: { school: University }) {
  const update = useAppStore((s) => s.updateUniversity);
  const g = school.graduate;
  const change = (patch: Partial<GraduateProgram>) =>
    g && update(school.id, { graduate: { ...g, ...patch } });
  return (
    <div className="glass-surface rounded-xl p-4 mb-4 grid gap-3">
      <h3 className="font-bold">{g ? "Graduate program" : "Application details"}</h3>
      <label>
        Application deadline
        <Input
          type="date"
          value={school.deadline}
          onChange={(e) => update(school.id, { deadline: e.target.value })}
        />
      </label>
      {!g && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Add graduate program details</summary>
          <p className="mt-2 text-sm">
            Keep existing essays, tasks and checklist. This removes the undergraduate round.
          </p>
          <button
            type="button"
            className="my-2 underline"
            onClick={() => {
              if (confirm("Convert this application to a graduate program?"))
                update(school.id, { round: "", graduate: { degree: "MS", program: "", term: "" } });
            }}
          >
            Convert to graduate application
          </button>
        </details>
      )}
      {g && (
        <>
          <ProgramFields edit value={g} onChange={(graduate) => update(school.id, { graduate })} />
          <div className="grid gap-3 @xl:grid-cols-2">
            <label>
              Faculty or lab contacts
              <Textarea
                value={g.faculty ?? ""}
                placeholder="Potential supervisor, research fit and last contact"
                onChange={(e) => change({ faculty: e.target.value })}
              />
            </label>
            <label>
              Funding terms
              <Textarea
                value={g.funding ?? ""}
                placeholder="Tuition waiver, TA or RA duties, guaranteed years, summer support and insurance"
                onChange={(e) => change({ funding: e.target.value })}
              />
            </label>
            <label>
              Faculty follow-up
              <Input
                type="date"
                value={g.contactDate ?? ""}
                onChange={(e) => change({ contactDate: e.target.value })}
              />
            </label>
            <label>
              Funding deadline
              <Input
                type="date"
                value={g.fundingDate ?? ""}
                onChange={(e) => change({ fundingDate: e.target.value })}
              />
            </label>
          </div>
          <label>
            <input
              type="checkbox"
              checked={g.fundingDone ?? false}
              onChange={(e) => change({ fundingDone: e.target.checked })}
            />{" "}
            Funding application complete
          </label>
        </>
      )}
    </div>
  );
}
