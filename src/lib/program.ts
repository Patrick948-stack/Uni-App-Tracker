import { uid } from "./id";
import type { University, GraduateProgram } from "@/types";

export function applicationLabel(school?: University) {
  if (!school) return "";
  const g = school.graduate;
  return g
    ? [school.name, [g.degree, g.program].filter(Boolean).join(" "), g.term].filter(Boolean).join(" · ")
    : school.name;
}

export function configureProgram(school: University, graduate?: GraduateProgram) {
  if (!graduate) return school;
  school.round = "";
  school.graduate = { ...graduate, program: graduate.program.trim(), term: graduate.term.trim() };
  school.submissionChecklist = [
    "Verify program prerequisites and test policies",
    "Upload transcripts from prior institutions",
    "Prepare CV or résumé",
    "Review statement of purpose",
    "Confirm required recommendations",
    "Check funding and assistantship requirements",
  ].map((label) => ({ label, done: false, id: uid() }));
  return school;
}
