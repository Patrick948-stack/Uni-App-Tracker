import { cleanEssay } from "@/lib/richText";
import { z } from "zod";

/**
 * Validates data crossing a real trust boundary: a JSON file the user picked
 * off their filesystem. Everything else in the app (the Zustand store's own
 * actions) is trusted internal code and isn't re-validated here — see the
 * course notes on "validate at boundaries, not everywhere."
 */

const linkEntrySchema = z.object({
  name: z.string(),
  link: z.string().optional(),
  tag: z.string().optional(),
  notes: z.string().optional(),
});

const checkItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  done: z.boolean(),
});

const guidedResearchNoteSchema = z.object({
  link: z.string(),
  notes: z.string(),
  done: z.boolean(),
});

const universitySchema = z.object({
  graduate: z
    .object({
      degree: z.string(),
      program: z.string(),
      term: z.string(),
      faculty: z.string().optional(),
      funding: z.string().optional(),
      contactDate: z.string().optional(),
      fundingDate: z.string().optional(),
      fundingDone: z.boolean().optional(),
      stipend: z.number().nonnegative().optional(),
    })
    .optional(),
  id: z.string(),
  name: z.string(),
  round: z.enum(["ED", "EA", "REA", "RD", "Rolling", "Other", ""]),
  deadline: z.string(),
  status: z.enum(["Researching", "Drafting", "Submitted"]),
  priority: z.enum(["low", "normal", "high"]),
  tags: z.array(z.string()),
  links: z.object({
    admissions: z.string(),
    npc: z.string(),
    portal: z.string(),
  }),
  feeNotes: z.string().optional(),
  annualCost: z.number().nonnegative().optional(),
  grants: z.number().nonnegative().optional(),
  interview: z.string().optional(),
  interviewDone: z.boolean().optional(),
  interviewNotes: z.string().optional(),
  decision: z.string().optional(),
  letters: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        due: z.string(),
        follow: z.string(),
        status: z.enum(["Requested", "Agreed", "Submitted", "Declined"]),
      }),
    )
    .optional(),
  notes: z.object({
    admissions: z.string(),
    academics: z.string(),
    location: z.string(),
    cost: z.string(),
    outcomes: z.string(),
  }),
  lists: z.object({
    courses: z.array(linkEntrySchema),
    research: z.array(linkEntrySchema),
    clubs: z.array(linkEntrySchema),
  }),
  pipelineStage: z.enum([
    "Researching",
    "In progress",
    "Essays drafted",
    "Ready to submit",
    "Submitted",
    "Waiting decision",
    "Accepted",
    "Waitlisted",
    "Rejected",
  ]),
  submissionChecklist: z.array(checkItemSchema),
  trackingPortal: z.string(),
  trackingCreds: z.string(),
  guidedResearch: z.record(z.string(), guidedResearchNoteSchema).optional(),
  createdAt: z.string(),
});

const taskSchema = z.object({
  id: z.string(),
  universityId: z.string(),
  title: z.string(),
  dueDate: z.string(),
  priority: z.enum(["low", "normal", "high"]),
  status: z.enum(["todo", "done"]),
  notes: z.string(),
});

const essaySchema = z.object({
  id: z.string(),
  universityId: z.string(),
  title: z.string(),
  prompt: z.string(),
  wordLimit: z.number(),
  status: z.enum(["Not started", "Draft", "Revised", "Final"]),
  bodyHtml: z.string().transform(cleanEssay),
  lastEdited: z.string(),
});

const storySnippetSchema = z.object({ id: z.string(), title: z.string(), body: z.string() });
const reusableBlockSchema = z.object({ id: z.string(), title: z.string(), body: z.string() });
const essaySnapshotSchema = z.object({
  id: z.string(),
  essayId: z.string(),
  title: z.string(),
  bodyHtml: z.string().transform(cleanEssay),
  createdAt: z.string(),
});
const dailySnapshotSchema = z.object({
  contents: z.string().optional(),
  id: z.string(),
  title: z.string(),
  createdAt: z.string(),
});

const versionSchema = z.object({
  kind: z.enum(["universities", "essays", "tasks", "storyVault", "reusableBlocks"]),
  id: z.string(),
  label: z.string(),
  date: z.iso.date(),
  at: z.iso.datetime(),
  before: z.string().optional(),
  after: z.string().optional(),
});
export type Revision = z.infer<typeof versionSchema>;
const appMetaSchema = z.object({
  revisions: z.array(versionSchema).max(100).optional(),
  workDays: z.array(z.iso.date()).optional(),
  progress: z
    .array(
      z.object({
        date: z.iso.date(),
        done: z.number().int().nonnegative(),
        total: z.number().int().nonnegative(),
      }),
    )
    .max(14)
    .optional(),
  version: z.literal(2),
  createdAt: z.string(),
  theme: z.enum(["light", "dark"]),
  focusSchoolId: z.string().nullable(),
  autoSnapshot: z.boolean(),
});

export const appStateSchema = z
  .object({
    meta: appMetaSchema,
    universities: z.array(universitySchema),
    tasks: z.array(taskSchema),
    essays: z.array(essaySchema),
    storyVault: z.array(storySnippetSchema),
    reusableBlocks: z.array(reusableBlockSchema),
    snapshots: z.array(essaySnapshotSchema),
    dailySnapshots: z.array(dailySnapshotSchema),
  })
  .refine((data) =>
    [
      data.universities,
      data.tasks,
      data.essays,
      data.storyVault,
      data.reusableBlocks,
      data.snapshots,
      data.dailySnapshots,
    ].every(
      (rows) => rows.every((row) => row.id.trim()) && new Set(rows.map((row) => row.id)).size === rows.length,
    ),
  );

export type ImportedAppState = z.infer<typeof appStateSchema>;
