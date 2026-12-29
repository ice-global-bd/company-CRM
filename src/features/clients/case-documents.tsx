"use client";
import {
  Check,
  CircleAlert,
  Download,
  Eye,
  FileArchive,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { StatusBadge, solidClass } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, Notice, Segmented } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { visaLabels } from "@/config/visa";
import type { CrmDocument, ServiceCase, VisaType } from "@/data/types";
import { cn, formatDate } from "@/lib/format";
import { UploadDialog } from "./document-dialogs";
import { DocumentDialog } from "./document-panel";
import { currentVersion, download, downloadZip } from "./files";
import { checklist, type RequirementRow, summarise } from "./model";

export function DocumentProgress({
  approved,
  required,
}: {
  approved: number;
  required: number;
}) {
  return (
    <span className="flex min-w-28 items-center gap-2 text-xs tabular-nums">
      <span
        role="progressbar"
        aria-label="Required documents approved"
        aria-valuemin={0}
        aria-valuemax={required}
        aria-valuenow={approved}
        className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-bg"
      >
        <span
          className="bar-grow block h-full bg-success"
          style={{ width: `${required ? (approved / required) * 100 : 0}%` }}
        />
      </span>
      <span className="w-10 shrink-0 text-right">
        {approved}/{required}
      </span>
    </span>
  );
}

type Filter = "all" | "missing" | "correction" | "review" | "approved";
const matches: Record<Filter, (r: RequirementRow) => boolean> = {
  all: () => true,
  missing: (r) => r.state === "Missing",
  correction: (r) =>
    ["Needs correction", "Rejected", "Expired"].includes(r.state),
  review: (r) => r.state === "Submitted" || r.state === "Under review",
  approved: (r) => r.state === "Approved",
};

/** One visa case's checklist and files. Only this category's requirements appear. */
export function CaseDocuments({
  item,
  types,
  documents,
  readOnly,
  clientName,
}: {
  item: ServiceCase;
  types: VisaType[];
  documents: CrmDocument[];
  readOnly?: boolean;
  /** Names the zip of all files. */
  clientName?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [uploading, setUploading] = useState<string | null>(null);
  const [openId, setOpenId] = useState("");
  const [zipping, setZipping] = useState(false);
  const files = documents.filter((d) => d.caseId === item.id);
  const zipAll = () => {
    setZipping(true);
    void downloadZip(
      files,
      [clientName, visaLabels[item.category], "documents"]
        .filter(Boolean)
        .join(" - "),
    ).finally(() => setZipping(false));
  };
  const rows = checklist(item, types, documents);
  const summary = summarise(rows);
  const requirements = rows.map((r) => r.requirement);
  const listed = new Set(rows.map((r) => r.document?.id));
  const others = documents.filter(
    (d) => d.caseId === item.id && !listed.has(d.id) && !d.requirementId,
  );
  const groups = [...new Set(rows.map((r) => r.requirement.category))];
  const shown = rows.filter(matches[filter]);
  const open = documents.find((d) => d.id === openId);
  const outstanding = rows.filter(
    (r) =>
      r.requirement.required &&
      (r.state === "Missing" || matches.correction(r)),
  );

  const line = (
    title: string,
    doc: CrmDocument | undefined,
    state: string,
    extra: { required?: boolean; soon?: boolean; requirementId?: string },
  ) => (
    <li
      key={doc?.id ?? extra.requirementId}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5"
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full",
          state === "Approved"
            ? solidClass.success
            : state === "Missing" || state === "Expired"
              ? solidClass.danger
              : "bg-neutral-bg text-ink-2",
        )}
      >
        {state === "Approved" ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <CircleAlert className="size-4" aria-hidden />
        )}
      </span>
      <span className="min-w-40 flex-1">
        {doc ? (
          <button
            type="button"
            onClick={() => setOpenId(doc.id)}
            className="cursor-pointer text-left font-semibold text-navy hover:underline"
          >
            {title}
          </button>
        ) : (
          <span className="font-semibold">{title}</span>
        )}
        <span className="block text-xs text-ink-2">
          {doc
            ? `${doc.category}: ${currentVersion(doc).fileName}, version ${currentVersion(doc).n}, ${formatDate(doc.uploadedAt)} by ${doc.uploadedBy}`
            : extra.required
              ? "Required, not yet received"
              : "Optional"}
          {doc?.expiresAt ? `. Expires ${formatDate(doc.expiresAt)}` : ""}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={state} />
        {extra.soon ? <StatusBadge status="Expiring soon" /> : null}
      </span>
      <span className="ml-auto flex items-center gap-1">
        {doc ? (
          <>
            <IconButton
              label={`Preview ${title}`}
              icon={Eye}
              onClick={() => setOpenId(doc.id)}
            />
            <IconButton
              label={`Download ${title}`}
              icon={Download}
              onClick={() => download(doc, currentVersion(doc))}
            />
          </>
        ) : readOnly ? null : (
          <Button
            size="sm"
            icon={Upload}
            onClick={() => setUploading(extra.requirementId ?? "")}
          >
            Upload
          </Button>
        )}
      </span>
    </li>
  );

  return (
    <div className="space-y-3">
      <Notice tone="warning">
        Example checklist for {visaLabels[item.category]}. It is not an official
        list of requirements; edit it under Visa requirements.
      </Notice>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label="Show documents"
            value={filter}
            onChange={setFilter}
            options={[
              ["all", `All ${rows.length}`],
              ["missing", `Missing ${summary.missing}`],
              ["correction", `Fix ${summary.correction}`],
              ["review", `To review ${summary.waiting}`],
              ["approved", `Approved ${summary.approved}`],
            ]}
          />
        </div>
        <span className="flex flex-wrap gap-2">
          {files.length ? (
            <Button
              icon={FileArchive}
              loading={zipping}
              onClick={zipAll}
              title="One zip file, with a folder for each category"
            >
              Download all ({files.length}) as zip
            </Button>
          ) : null}
          {readOnly ? null : (
            <Button
              variant="primary"
              icon={Upload}
              onClick={() => setUploading("")}
            >
              Upload document
            </Button>
          )}
        </span>
      </div>
      {outstanding.length ? (
        <p className="text-xs">
          <b>Still needed from the client:</b>{" "}
          {outstanding.map((r) => r.requirement.label).join(", ")}.
        </p>
      ) : (
        <p className="text-xs text-success">
          Nothing outstanding on the required list.
        </p>
      )}
      {shown.length ? (
        groups.map((group) => {
          const inGroup = shown.filter((r) => r.requirement.category === group);
          return inGroup.length ? (
            <Card key={group} title={group}>
              <ul className="divide-y divide-line">
                {inGroup.map((r) =>
                  line(
                    r.document?.name ?? r.requirement.label,
                    r.document,
                    r.state,
                    {
                      required: r.requirement.required,
                      soon: r.expiringSoon,
                      requirementId: r.requirement.id,
                    },
                  ),
                )}
              </ul>
            </Card>
          ) : null;
        })
      ) : (
        <EmptyState title="Nothing in this view" />
      )}
      {filter === "all" && others.length ? (
        <Card title="Other documents">
          <ul className="divide-y divide-line">
            {others.map((d) => line(d.name, d, d.status, {}))}
          </ul>
        </Card>
      ) : null}
      {uploading !== null ? (
        <UploadDialog
          item={item}
          requirements={requirements}
          requirementId={uploading || undefined}
          onClose={() => setUploading(null)}
        />
      ) : null}
      {open ? (
        <DocumentDialog doc={open} onClose={() => setOpenId("")} />
      ) : null}
    </div>
  );
}
