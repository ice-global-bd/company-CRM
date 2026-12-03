"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  StatCard,
  StatGrid,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { type FieldSpec, FormDialog } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { destinations, documentCategories } from "@/config/lists";
import { useList, useSave } from "@/data";
import type { KnowledgeRecord, Source } from "@/data/types";
import { useAccess } from "@/features/shared/lookups";
import { formatDate, fromDhakaInput } from "@/lib/format";
import { BookOpen, CircleAlert, CircleCheck, Clock } from "lucide-react";

type Spec = [label: string, type?: FieldSpec["type"]];
/** Structured fields per record type (spec 10.10). Numeric values use numeric inputs. */
const schemas: Record<string, Spec[]> = {
  Destinations: [["Notes", "textarea"]],
  Universities: [
    ["Location"],
    ["Official website", "url"],
    ["Programmes"],
    ["Degree levels"],
  ],
  Programmes: [
    ["University"],
    ["Degree level"],
    ["Duration (months)", "number"],
    ["Intakes"],
  ],
  Tuition: [
    ["Minimum fee", "number"],
    ["Maximum fee", "number"],
    ["Original currency"],
    ["Estimated BDT (estimate)", "number"],
    ["Rate date", "date"],
    ["Academic year"],
  ],
  Scholarships: [
    ["Availability"],
    ["Eligibility", "textarea"],
    ["Deadline", "date"],
    ["Academic year"],
  ],
  "Admission requirements": [
    ["Qualification"],
    ["Minimum CGPA", "number"],
    ["Grade scale", "number"],
    ["IELTS / PTE", "number"],
    ["Subject requirements"],
    ["Documents"],
    ["Intake"],
  ],
  "Student visa": [
    ["Requirements", "textarea"],
    ["Financial and bank-statement requirements", "textarea"],
    ["Documents"],
    ["Application guidance", "textarea"],
  ],
  "Work visa": [
    ["Eligible occupations"],
    ["Qualifications"],
    ["Experience"],
    ["Skills"],
    ["Other criteria", "textarea"],
    ["Documents"],
  ],
  Documents: [["Topic"]],
};
const sections = Object.keys(schemas);
const workflow: KnowledgeRecord["workflow"][] = [
  "Draft",
  "In review",
  "Published",
  "Archived",
];

function RecordDialog({
  section,
  record,
  onClose,
}: {
  section: string;
  record?: KnowledgeRecord;
  onClose: () => void;
}) {
  const save = useSave("knowledge");
  const specs = schemas[section] ?? [];
  const isDocument = section === "Documents";
  return (
    <FormDialog
      open
      onClose={onClose}
      title={record ? "Edit record" : `New ${section.toLowerCase()} record`}
      submitLabel="Save record"
      initial={{
        title: record?.title ?? "",
        country: record?.country ?? "",
        status: record?.status ?? "Unverified",
        sourceUrl: record?.sourceUrl ?? "",
        lastVerified: record?.lastVerified?.slice(0, 10) ?? "",
        reviewer: record?.reviewer ?? "",
        ...Object.fromEntries(
          specs.map(([label], i) => [
            `d${i}`,
            record?.details[label]?.replace(/^—$/, "") ?? "",
          ]),
        ),
      }}
      fields={[
        ...(isDocument
          ? [{ name: "title", label: "File", type: "file" as const }]
          : [{ name: "title", label: "Name" }]),
        {
          name: "country",
          label: "Country",
          type: "combobox",
          options: destinations,
        },
        ...specs.map(
          ([label, type], i): FieldSpec => ({
            name: `d${i}`,
            label,
            type: type ?? "text",
            optional: true,
          }),
        ),
        {
          name: "status",
          label: "Verification status",
          type: "select",
          options: ["Unverified", "Verified", "Due for review", "Outdated"],
        },
        { name: "sourceUrl", label: "Source URL", type: "url", optional: true },
        {
          name: "lastVerified",
          label: "Date checked",
          type: "date",
          optional: true,
        },
        { name: "reviewer", label: "Reviewer", optional: true },
      ]}
      validate={(v) => {
        const errors: Record<string, string> = {};
        if (v.status === "Verified") {
          if (!v.sourceUrl)
            errors.sourceUrl = "A verified record needs a source URL";
          if (!v.lastVerified)
            errors.lastVerified = "A verified record needs the date checked";
        }
        return errors;
      }}
      onSubmit={async (v) => {
        const patch = {
          title: String(v.title),
          country: String(v.country),
          status: v.status as KnowledgeRecord["status"],
          sourceUrl: String(v.sourceUrl) || undefined,
          lastVerified: v.lastVerified
            ? fromDhakaInput(String(v.lastVerified))
            : undefined,
          reviewer: String(v.reviewer) || undefined,
          details: {
            ...Object.fromEntries(
              specs.map(([label], i) => [label, String(v[`d${i}`]) || "—"]),
            ),
            ...(isDocument
              ? { Processing: record?.details.Processing ?? "Pending" }
              : {}),
          },
        };
        await withToast(
          save.mutateAsync(
            record
              ? { id: record.id, patch }
              : { create: { ...patch, section, workflow: "Draft" } },
          ),
          "Record saved",
        );
      }}
    />
  );
}

export function Knowledge() {
  const records = useList("knowledge");
  const sources = useList("sources");
  const save = useSave("knowledge");
  const saveSource = useSave("sources");
  const access = useAccess("knowledge");
  const canEdit = access === "full" || access === "limited";
  const [openId, setOpenId] = useState("");
  const [editing, setEditing] = useState<{
    section: string;
    record?: KnowledgeRecord;
  } | null>(null);
  const [addingSource, setAddingSource] = useState(false);

  const columns: Column<KnowledgeRecord>[] = [
    { id: "title", header: "Name", value: (r) => r.title },
    { id: "section", header: "Type", value: (r) => r.section },
    { id: "country", header: "Country", value: (r) => r.country, filter: true },
    {
      id: "status",
      header: "Status",
      value: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
      filter: true,
    },
    {
      id: "workflow",
      header: "Publishing",
      value: (r) => r.workflow,
      cell: (r) => <StatusBadge status={r.workflow} />,
      filter: true,
    },
    {
      id: "verified",
      header: "Last verified",
      value: (r) => r.lastVerified ?? "",
      cell: (r) => formatDate(r.lastVerified),
    },
    { id: "reviewer", header: "Reviewer", value: (r) => r.reviewer ?? "" },
  ];
  const sourceColumns: Column<Source>[] = [
    { id: "title", header: "Title", value: (s) => s.title },
    {
      id: "url",
      header: "URL",
      value: (s) => s.url,
      cell: (s) => (
        <a
          href={s.url}
          target="_blank"
          rel="noreferrer"
          className="break-all text-navy underline"
        >
          {s.url}
        </a>
      ),
    },
    { id: "type", header: "Type", value: (s) => s.type, filter: true },
    { id: "country", header: "Country", value: (s) => s.country, filter: true },
    {
      id: "checked",
      header: "Date checked",
      value: (s) => s.checkedOn ?? "",
      cell: (s) => formatDate(s.checkedOn),
    },
    { id: "reviewer", header: "Reviewer", value: (s) => s.reviewer ?? "" },
    {
      id: "status",
      header: "Status",
      value: (s) => s.status,
      cell: (s) => <StatusBadge status={s.status} />,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="AI & channels"
        title="Knowledge base"
        subtitle={
          access === "limited"
            ? "Limited access for your role."
            : "Records the assistant may later rely on."
        }
      />
      <DataState queries={[records, sources]}>
        {(rows, sourceRows) => {
          const count = (s: KnowledgeRecord["status"]) =>
            rows.length ? rows.filter((r) => r.status === s).length : undefined;
          const table = (list: KnowledgeRecord[], section?: string) => (
            <>
              {section && canEdit ? (
                <Button
                  variant="primary"
                  icon={Plus}
                  onClick={() => setEditing({ section })}
                >
                  {section === "Documents"
                    ? "Upload document (mock)"
                    : "Add record"}
                </Button>
              ) : null}
              <DataTable
                label={(section ?? "records").toLowerCase()}
                rows={list}
                columns={columns}
                onOpen={(r) => setOpenId(r.id)}
              />
            </>
          );
          const record = rows.find((r) => r.id === openId);
          return (
            <>
              <Tabs
                items={[
                  {
                    id: "overview",
                    label: "Overview",
                    content: (
                      <>
                        <StatGrid>
                          <StatCard
                            icon={CircleCheck}
                            tone="success"
                            label="Verified"
                            value={count("Verified")}
                          />
                          <StatCard
                            icon={Clock}
                            tone="warning"
                            label="Due for review"
                            value={count("Due for review")}
                          />
                          <StatCard
                            icon={CircleAlert}
                            tone="danger"
                            label="Outdated"
                            value={count("Outdated")}
                          />
                          <StatCard
                            icon={BookOpen}
                            tone="neutral"
                            label="Unverified"
                            value={count("Unverified")}
                          />
                        </StatGrid>
                        <Card title="Destinations list">
                          <p>{destinations.join(" · ")}</p>
                          <p className="text-[13px] text-ink-2">
                            Editable data in Settings. Whether to add the United
                            Kingdom is an open question.
                          </p>
                        </Card>
                      </>
                    ),
                  },
                  ...sections.map((s) => ({
                    id: s,
                    label: s,
                    content: table(
                      rows.filter((r) => r.section === s),
                      s,
                    ),
                  })),
                  {
                    id: "sources",
                    label: "Sources",
                    content: (
                      <>
                        {canEdit ? (
                          <Button
                            variant="primary"
                            icon={Plus}
                            onClick={() => setAddingSource(true)}
                          >
                            Add source
                          </Button>
                        ) : null}
                        <DataTable
                          label="sources"
                          rows={sourceRows}
                          columns={sourceColumns}
                        />
                      </>
                    ),
                  },
                  {
                    id: "review",
                    label: "Review queue",
                    content: table(
                      rows.filter(
                        (r) =>
                          r.workflow === "In review" ||
                          r.status === "Due for review" ||
                          r.status === "Outdated",
                      ),
                    ),
                  },
                  {
                    id: "history",
                    label: "Version history",
                    content: (
                      <Card title="Version history">
                        <Timeline
                          items={rows
                            .filter((r) => r.lastVerified)
                            .map((r) => ({
                              id: r.id,
                              title: `${r.title}: ${r.workflow}`,
                              at: r.lastVerified as string,
                              meta: r.reviewer,
                            }))}
                        />
                      </Card>
                    ),
                  },
                ]}
              />
              {record ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={record.title}
                  description={`${record.section} · ${record.country}`}
                >
                  <div className="space-y-4">
                    <p className="flex flex-wrap gap-2">
                      <StatusBadge status={record.status} />
                      <StatusBadge status={record.workflow} />
                    </p>
                    {record.status === "Outdated" ||
                    record.status === "Due for review" ? (
                      <Notice tone="warning">
                        The assistant should not rely on this until re-verified.
                      </Notice>
                    ) : null}
                    <DetailList
                      columns={1}
                      items={[
                        ...Object.entries(record.details),
                        ["Last verified", formatDate(record.lastVerified)],
                        ["Reviewer", record.reviewer],
                        ["Linked source", record.sourceUrl],
                      ]}
                    />
                    {canEdit ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setEditing({ section: record.section, record })
                          }
                        >
                          Edit
                        </Button>
                        {workflow
                          .filter(
                            (w) =>
                              w !== record.workflow &&
                              (access === "full" ||
                                w === "Draft" ||
                                w === "In review"),
                          )
                          .map((w) => (
                            <Button
                              key={w}
                              onClick={() =>
                                void withToast(
                                  save.mutateAsync({
                                    id: record.id,
                                    patch: { workflow: w },
                                  }),
                                  `Moved to ${w}`,
                                ).catch(() => {})
                              }
                            >
                              Move to {w}
                            </Button>
                          ))}
                      </div>
                    ) : null}
                  </div>
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
      {editing ? (
        <RecordDialog {...editing} onClose={() => setEditing(null)} />
      ) : null}
      {addingSource ? (
        <FormDialog
          open
          onClose={() => setAddingSource(false)}
          title="Add source"
          submitLabel="Add source"
          initial={{ status: "Unverified" }}
          fields={[
            { name: "title", label: "Title" },
            { name: "url", label: "URL", type: "url" },
            {
              name: "type",
              label: "Type",
              type: "select",
              options: ["government", "university", "other"],
            },
            {
              name: "country",
              label: "Country",
              type: "combobox",
              options: destinations,
            },
            {
              name: "checkedOn",
              label: "Date checked",
              type: "date",
              optional: true,
            },
            { name: "reviewer", label: "Reviewer", optional: true },
            {
              name: "status",
              label: "Status",
              type: "select",
              options: ["Unverified", "Verified", "Due for review", "Outdated"],
            },
            {
              name: "category",
              label: "Covers",
              type: "select",
              options: documentCategories,
              optional: true,
            },
          ]}
          validate={(v): Record<string, string> =>
            v.status === "Verified" && !v.checkedOn
              ? { checkedOn: "A verified source needs the date checked" }
              : {}
          }
          onSubmit={async (v) => {
            await withToast(
              saveSource.mutateAsync({
                create: {
                  title: String(v.title),
                  url: String(v.url),
                  type: v.type as Source["type"],
                  country: String(v.country),
                  checkedOn: v.checkedOn
                    ? fromDhakaInput(String(v.checkedOn))
                    : undefined,
                  reviewer: String(v.reviewer) || undefined,
                  status: v.status as Source["status"],
                },
              }),
              "Source added",
            );
          }}
        />
      ) : null}
    </>
  );
}
