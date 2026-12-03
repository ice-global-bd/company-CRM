"use client";
import { type FieldSpec, FormDialog } from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { useSave } from "@/data";
import type { Field, StudyProfile, WorkProfile } from "@/data/types";

/** Keeps the old origin and time when a value is unchanged; edits become self-reported. */
function next<T>(old: Field<T> | undefined, value: T | null): Field<T> {
  if (old && JSON.stringify(old.value) === JSON.stringify(value)) return old;
  return {
    value,
    origin: "self_reported",
    updatedAt: new Date().toISOString(),
  };
}

const text = (v: unknown) => String(v ?? "").trim() || null;
const number = (v: unknown) => (text(v) === null ? null : Number(v));
const list = (v: unknown) => {
  const items = String(v ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return items.length ? items : null;
};
const optional = (
  name: string,
  label: string,
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ name, label, optional: true, ...extra });

export function StudyProfileDialog({
  leadId,
  profile: p,
  onClose,
}: {
  leadId: string;
  profile?: StudyProfile;
  onClose: () => void;
}) {
  const save = useSave("studyProfiles");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Edit study profile"
      description="Leave a field empty if it is not known."
      submitLabel="Save profile"
      initial={{
        subject: p?.subject.value ?? "",
        university: p?.university.value ?? "",
        qualification: p?.qualification.value ?? "",
        institution: p?.institution.value ?? "",
        passingYear: String(p?.passingYear.value ?? ""),
        score: String(p?.grade.value?.score ?? ""),
        scale: String(p?.grade.value?.scale ?? ""),
        test: p?.languageTest.value?.test ?? "",
        testScore: String(p?.languageTest.value?.score ?? ""),
        budget: String(p?.budget.value?.amount ?? ""),
        currency: p?.budget.value?.currency ?? "BDT",
        sponsor: p?.sponsor.value ?? "",
        bank: p?.bankStatementAvailable.value ?? "",
      }}
      fields={[
        optional("subject", "Preferred subject or programme"),
        optional("university", "Preferred university"),
        optional("qualification", "Academic qualification"),
        optional("institution", "Educational institution"),
        optional("passingYear", "Passing year", { type: "number" }),
        optional("score", "CGPA or grade", { type: "number" }),
        optional("scale", "Grade scale", { type: "number" }),
        optional("test", "English test", {
          type: "select",
          options: ["IELTS", "PTE", ["none", "No test yet"]],
        }),
        optional("testScore", "Test score", { type: "number" }),
        optional("budget", "Approximate budget", { type: "number" }),
        {
          name: "currency",
          label: "Budget currency",
          type: "select",
          options: ["BDT", "USD", "AUD", "CAD", "EUR"],
        },
        optional("sponsor", "Financial sponsor"),
        optional("bank", "Bank statement available", {
          type: "select",
          options: [
            ["yes", "Yes"],
            ["no", "No"],
            ["not_sure", "Not sure"],
          ],
        }),
      ]}
      validate={(v): Record<string, string> =>
        v.score && !v.scale
          ? { scale: "Give the scale for this grade" }
          : v.score && Number(v.score) > Number(v.scale)
            ? { score: "Grade cannot be higher than the scale" }
            : {}
      }
      onSubmit={async (v) => {
        const score = number(v.score);
        const test = text(v.test) as "IELTS" | "PTE" | "none" | null;
        const amount = number(v.budget);
        const patch = {
          subject: next(p?.subject, text(v.subject)),
          university: next(p?.university, text(v.university)),
          qualification: next(p?.qualification, text(v.qualification)),
          institution: next(p?.institution, text(v.institution)),
          passingYear: next(p?.passingYear, number(v.passingYear)),
          grade: next(
            p?.grade,
            score === null ? null : { score, scale: Number(v.scale) },
          ),
          languageTest: next(
            p?.languageTest,
            test === null
              ? null
              : { test, score: number(v.testScore) ?? undefined },
          ),
          budget: next(
            p?.budget,
            amount === null ? null : { amount, currency: String(v.currency) },
          ),
          sponsor: next(p?.sponsor, text(v.sponsor)),
          bankStatementAvailable: next(
            p?.bankStatementAvailable,
            text(v.bank) as "yes" | "no" | "not_sure" | null,
          ),
        };
        await withToast(
          save.mutateAsync(
            p ? { id: p.id, patch } : { create: { ...patch, id: leadId } },
          ),
          "Profile saved",
        );
      }}
    />
  );
}

export function WorkProfileDialog({
  leadId,
  profile: p,
  onClose,
}: {
  leadId: string;
  profile?: WorkProfile;
  onClose: () => void;
}) {
  const save = useSave("workProfiles");
  const jobs = p?.experience.value ?? [];
  // One empty row is always offered so experience entries can be added.
  const rows = Array.from({ length: jobs.length + 1 }, (_, i) => i);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Edit work profile"
      description="Separate several qualifications or skills with commas."
      submitLabel="Save profile"
      initial={{
        occupation: p?.occupation.value ?? "",
        industry: p?.preferredIndustry.value ?? "",
        education: p?.education.value?.join(", ") ?? "",
        skills: p?.skills.value?.join(", ") ?? "",
        ...Object.fromEntries(
          jobs.flatMap((j, i) => [
            [`role${i}`, j.role],
            [`employer${i}`, j.employer ?? ""],
            [`months${i}`, String(j.months ?? "")],
          ]),
        ),
      }}
      fields={[
        optional("occupation", "Occupation"),
        optional("industry", "Preferred job or industry"),
        optional("education", "Educational qualifications", { full: true }),
        optional("skills", "Skills", { full: true }),
        ...rows.flatMap((i) => [
          optional(`role${i}`, `Experience ${i + 1}: role`),
          optional(`employer${i}`, `Experience ${i + 1}: employer`),
          optional(`months${i}`, `Experience ${i + 1}: months`, {
            type: "number",
          }),
        ]),
      ]}
      onSubmit={async (v) => {
        const experience = rows
          .filter((i) => text(v[`role${i}`]))
          .map((i) => ({
            role: String(v[`role${i}`]).trim(),
            employer: text(v[`employer${i}`]) ?? undefined,
            months: number(v[`months${i}`]) ?? undefined,
          }));
        const patch = {
          occupation: next(p?.occupation, text(v.occupation)),
          preferredIndustry: next(p?.preferredIndustry, text(v.industry)),
          education: next(p?.education, list(v.education)),
          skills: next(p?.skills, list(v.skills)),
          experience: next(
            p?.experience,
            experience.length ? experience : null,
          ),
        };
        await withToast(
          save.mutateAsync(
            p ? { id: p.id, patch } : { create: { ...patch, id: leadId } },
          ),
          "Profile saved",
        );
      }}
    />
  );
}
