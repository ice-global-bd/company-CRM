"use client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StageBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { leadStages } from "@/config/lists";
import { useList } from "@/data";
import type { Lead, StudyProfile, WorkProfile } from "@/data/types";
import { useScopedLeads, useStaff } from "@/features/shared/lookups";
import { formatMoney } from "@/lib/format";
import { LeadDialog } from "./lead-dialog";
import { RevealPhone } from "./lead-workspace";

const stageName = (l: Lead) =>
  leadStages.find((s) => s.id === l.stageId)?.label ?? l.stageId;

function common(nameOf: (id?: string) => string): Column<Lead>[] {
  return [
    { id: "name", header: "Name", value: (l) => l.fullName },
    {
      id: "phone",
      header: "Phone",
      value: (l) => l.phone ?? "",
      cell: (l) => <RevealPhone phone={l.phone} />,
    },
    {
      id: "country",
      header: "Preferred country",
      value: (l) => l.destination ?? "",
      filter: true,
    },
    {
      id: "stage",
      header: "Stage",
      value: stageName,
      cell: (l) => <StageBadge stageId={l.stageId} />,
      filter: true,
    },
    {
      id: "owner",
      header: "Counsellor",
      value: (l) => nameOf(l.ownerId),
      filter: true,
    },
  ];
}

function ClientList({
  type,
  title,
  subtitle,
  base,
  addLabel,
}: {
  type: Lead["type"];
  title: string;
  subtitle: string;
  base: string;
  addLabel: string;
}) {
  const router = useRouter();
  const leads = useScopedLeads();
  const study = useList("studyProfiles");
  const work = useList("workProfiles");
  const { nameOf } = useStaff();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
            {addLabel}
          </Button>
        }
      />
      <DataState queries={[leads, study, work]}>
        {(rows, studies, works) => {
          const s = (id: string): StudyProfile | undefined =>
            studies.find((p) => p.id === id);
          const w = (id: string): WorkProfile | undefined =>
            works.find((p) => p.id === id);
          const extra: Column<Lead>[] =
            type === "study"
              ? [
                  {
                    id: "subject",
                    header: "Preferred subject",
                    value: (l) => s(l.id)?.subject.value ?? "",
                  },
                  {
                    id: "university",
                    header: "Preferred university",
                    value: (l) => s(l.id)?.university.value ?? "",
                  },
                  {
                    id: "qualification",
                    header: "Qualification",
                    value: (l) => s(l.id)?.qualification.value ?? "",
                    filter: true,
                  },
                  {
                    id: "grade",
                    header: "CGPA",
                    value: (l) => s(l.id)?.grade.value?.score ?? "",
                  },
                  {
                    id: "test",
                    header: "IELTS / PTE",
                    value: (l) => {
                      const t = s(l.id)?.languageTest.value;
                      return t
                        ? t.test === "none"
                          ? "No test"
                          : `${t.test} ${t.score}`
                        : "";
                    },
                  },
                  {
                    id: "intake",
                    header: "Intake",
                    value: (l) => l.intake ?? "",
                    filter: true,
                  },
                  {
                    id: "budget",
                    header: "Budget",
                    value: (l) => s(l.id)?.budget.value?.amount ?? 0,
                    cell: (l) => formatMoney(s(l.id)?.budget.value),
                    align: "right",
                    hidden: true,
                  },
                  {
                    id: "sponsor",
                    header: "Sponsor",
                    value: (l) => s(l.id)?.sponsor.value ?? "",
                    hidden: true,
                  },
                ]
              : [
                  {
                    id: "occupation",
                    header: "Occupation",
                    value: (l) => w(l.id)?.occupation.value ?? "",
                    filter: true,
                  },
                  {
                    id: "industry",
                    header: "Preferred industry",
                    value: (l) => w(l.id)?.preferredIndustry.value ?? "",
                  },
                  {
                    id: "experience",
                    header: "Experience (months)",
                    value: (l) =>
                      w(l.id)?.experience.value?.reduce(
                        (n, e) => n + (e.months ?? 0),
                        0,
                      ) ?? "",
                  },
                  {
                    id: "skills",
                    header: "Skills",
                    value: (l) => w(l.id)?.skills.value?.join(", ") ?? "",
                  },
                  {
                    id: "education",
                    header: "Education",
                    value: (l) => w(l.id)?.education.value?.join(", ") ?? "",
                    hidden: true,
                  },
                ];
          const [name, phone, ...rest] = common(nameOf);
          return (
            <DataTable
              label={title.toLowerCase()}
              rows={rows.filter((l) => l.type === type)}
              columns={[
                name as Column<Lead>,
                ...extra.slice(0, 2),
                phone as Column<Lead>,
                ...rest,
                ...extra.slice(2),
              ]}
              onOpen={(l) => router.push(`${base}/${l.id}`)}
            />
          );
        }}
      </DataState>
      {adding ? (
        <LeadDialog open onClose={() => setAdding(false)} defaultType={type} />
      ) : null}
    </>
  );
}

export const Students = () => (
  <ClientList
    type="study"
    title="Students"
    subtitle="Study-abroad profiles. Each student is also a lead."
    base="/students"
    addLabel="Add student"
  />
);
export const WorkClients = () => (
  <ClientList
    type="work"
    title="Work visa clients"
    subtitle="People interested in overseas employment."
    base="/work-clients"
    addLabel="Add work client"
  />
);
