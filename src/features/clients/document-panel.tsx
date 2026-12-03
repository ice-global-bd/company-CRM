"use client";
import { Download, ExternalLink, Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, OriginBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailList, Notice, Tabs, Timeline } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Dialog } from "@/components/ui/overlay";
import { withToast } from "@/components/ui/toast";
import { documentGroups, reviewStatuses } from "@/config/visa";
import { crm, useSave } from "@/data";
import type {
  CrmDocument,
  DocumentVersion,
  ExtractedField,
  ReviewStatus,
} from "@/data/types";
import { formatDate, formatDateTime, fromDhakaInput } from "@/lib/format";
import { ReplaceDialog } from "./document-dialogs";
import { currentVersion, download, versionUrl } from "./files";
import { documentState } from "./model";

function Preview({
  doc,
  version,
}: {
  doc: CrmDocument;
  version: DocumentVersion;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(versionUrl(doc, version)), [doc, version]);
  const type = version.url
    ? /\.pdf$/i.test(version.fileName)
      ? "pdf"
      : /\.docx$/i.test(version.fileName)
        ? "docx"
        : "image"
    : doc.type;
  if (type === "docx")
    return (
      <p className="rounded-card bg-light p-8 text-center text-ink-2">
        DOCX files cannot be previewed in the browser. Download to open it.
      </p>
    );
  if (!url)
    return (
      <p className="rounded-card bg-light p-8 text-center text-ink-2">
        Preparing preview…
      </p>
    );
  return (
    <div className="space-y-1">
      <div className="overflow-hidden rounded-card border border-line-2 bg-neutral-bg">
        {type === "pdf" ? (
          <iframe
            src={url}
            title={`Preview of ${doc.name}`}
            className="h-[50vh] min-h-72 w-full"
          />
        ) : (
          <img
            src={url}
            alt={`Preview of ${doc.name}`}
            className="mx-auto max-h-[50vh] w-auto max-w-full object-contain"
          />
        )}
      </div>
      <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
        <span>
          Version {version.n}: {version.fileName}
          {version.url ? "" : " (generated sample)"}
        </span>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 font-semibold text-navy underline"
        >
          <ExternalLink className="size-3" aria-hidden />
          Open in a new tab
        </a>
      </p>
    </div>
  );
}

/** Preview, review, versions, notes and access history of one document. */
export function DocumentBody({ doc }: { doc: CrmDocument }) {
  const save = useSave("documents");
  const [shown, setShown] = useState<number>();
  const [dialog, setDialog] = useState<"edit" | "replace" | null>(null);
  const [verdict, setVerdict] = useState<ReviewStatus | null>(null);
  const [note, setNote] = useState("");
  const version =
    doc.versions.find((v) => v.n === shown) ?? currentVersion(doc);
  const logged = useRef("");
  const { state, expiringSoon } = documentState(doc);

  // Opening a document is itself recorded.
  useEffect(() => {
    if (logged.current === doc.id) return;
    logged.current = doc.id;
    save.mutate({
      id: doc.id,
      patch: {
        log: [
          { at: new Date().toISOString(), by: "You", action: "Viewed" },
          ...doc.log,
        ],
      },
    });
  }, [doc.id, doc.log, save.mutate]);

  /** Reads the latest record so that quick successive changes do not overwrite each other. */
  const change = async (
    patch: Partial<CrmDocument>,
    action: string,
    message: string,
  ) => {
    const latest = await crm.documents.get(doc.id);
    await withToast(
      save.mutateAsync({
        id: doc.id,
        patch: {
          ...patch,
          log: [
            { at: new Date().toISOString(), by: "You", action },
            ...latest.log,
          ],
        },
      }),
      message,
    );
  };
  const review = (status: ReviewStatus, reason?: string) =>
    change(
      {
        status,
        comments: reason
          ? [
              {
                at: new Date().toISOString(),
                by: "You",
                text: `${status}: ${reason}`,
              },
              ...doc.comments,
            ]
          : doc.comments,
      },
      `Status set to ${status}`,
      `Marked ${status.toLowerCase()}`,
    );

  const details = (
    <>
      <DetailList
        items={[
          ["Category", doc.category],
          ["Description", doc.description ?? "—"],
          [
            "Expiry date",
            doc.expiresAt ? formatDate(doc.expiresAt) : "No expiry",
          ],
          [
            "File",
            `${doc.type.toUpperCase()}, ${currentVersion(doc).sizeKb} KB`,
          ],
          [
            "Last uploaded",
            `${formatDateTime(doc.uploadedAt)} by ${doc.uploadedBy}`,
          ],
          ["Received via", doc.uploadedVia],
        ]}
      />
      <Button size="sm" icon={Pencil} onClick={() => setDialog("edit")}>
        Edit details
      </Button>
    </>
  );

  const versions = (
    <ul className="divide-y divide-line">
      {[...doc.versions].reverse().map((v) => (
        <li
          key={v.n}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <span>
            <b>Version {v.n}</b>{" "}
            {v.n === currentVersion(doc).n ? (
              <Badge tone="info">Current</Badge>
            ) : null}
            <span className="block text-[13px] text-ink-2">
              {v.fileName}, {v.sizeKb} KB, {formatDateTime(v.at)} by {v.by}
            </span>
          </span>
          <span className="flex gap-2">
            <Button size="sm" onClick={() => setShown(v.n)}>
              Preview
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (download(doc, v))
                  void change(
                    {},
                    `Downloaded version ${v.n}`,
                    "Download started",
                  );
              }}
            >
              Download
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );

  const notes = (
    <>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const text = note.trim();
          if (!text) return;
          void change(
            {
              comments: [
                { at: new Date().toISOString(), by: "You", text },
                ...doc.comments,
              ],
            },
            "Added a note",
            "Note added",
          ).then(() => setNote(""));
        }}
      >
        <input
          aria-label="New internal note"
          className="control"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Internal note about this document"
        />
        <Button type="submit" variant="secondary" disabled={!note.trim()}>
          Add
        </Button>
      </form>
      {doc.comments.length ? (
        <ul className="space-y-2">
          {doc.comments.map((c) => (
            <li
              key={`${c.at}-${c.text}`}
              className="rounded-card bg-warning-bg p-3"
            >
              <p>{c.text}</p>
              <p className="text-xs text-ink-2">
                {c.by}, {formatDateTime(c.at)}. Only staff see this.
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-2">No notes on this document.</p>
      )}
    </>
  );

  const setField = (
    id: string,
    patch: Partial<ExtractedField>,
    action: string,
  ) =>
    change(
      {
        extracted: doc.extracted?.map((f) =>
          f.id === id ? { ...f, ...patch } : f,
        ),
      },
      action,
      action,
    );
  const extraction = doc.extracted ? (
    <ul className="space-y-2">
      {doc.extracted.map((f) => (
        <li key={f.id} className="rounded-card border border-line-2 p-3">
          <p className="text-xs font-semibold text-ink-2">
            {f.section}: {f.label}
          </p>
          <p className="font-medium">{f.value}</p>
          <p className="my-1 flex flex-wrap gap-2">
            <OriginBadge
              origin={
                f.state === "Confirmed" ? "staff_verified" : "cv_extracted"
              }
            />
            <Badge tone={f.confidence === "Low" ? "warning" : "neutral"}>
              Confidence hint: {f.confidence}
            </Badge>
            {f.state === "Rejected" ? (
              <Badge tone="danger">Rejected</Badge>
            ) : null}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={f.state === "Confirmed"}
              onClick={() =>
                void setField(
                  f.id,
                  { state: "Confirmed" },
                  `Confirmed ${f.label}`,
                )
              }
            >
              Confirm
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={f.state === "Rejected"}
              onClick={() =>
                void setField(
                  f.id,
                  { state: "Rejected" },
                  `Rejected ${f.label}`,
                )
              }
            >
              Reject
            </Button>
          </div>
        </li>
      ))}
    </ul>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={state} />
        {expiringSoon ? <StatusBadge status="Expiring soon" /> : null}
        <label className="ml-auto flex items-center gap-2 text-[13px] font-semibold">
          Review status
          <select
            className="control !min-h-9 !w-auto"
            value={doc.status}
            onChange={(e) => {
              const next = e.target.value as ReviewStatus;
              if (next === "Needs correction" || next === "Rejected")
                setVerdict(next);
              else void review(next);
            }}
          >
            {reviewStatuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {state === "Expired" ? (
        <Notice tone="danger">
          This document has expired. Ask the client for a new one.
        </Notice>
      ) : null}
      <Preview doc={doc} version={version} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={doc.status === "Approved"}
          onClick={() => void review("Approved")}
        >
          Approve
        </Button>
        <Button onClick={() => setVerdict("Needs correction")}>
          Needs correction
        </Button>
        <Button variant="ghost" onClick={() => setVerdict("Rejected")}>
          Reject
        </Button>
        <Button
          icon={Download}
          onClick={() => {
            if (download(doc, version))
              void change(
                {},
                `Downloaded version ${version.n}`,
                "Download started",
              );
          }}
        >
          Download
        </Button>
        <Button icon={RefreshCw} onClick={() => setDialog("replace")}>
          Replace
        </Button>
      </div>
      <Tabs
        items={[
          { id: "details", label: "Details", content: details },
          {
            id: "versions",
            label: `Versions (${doc.versions.length})`,
            content: versions,
          },
          {
            id: "notes",
            label: `Notes (${doc.comments.length})`,
            content: notes,
          },
          {
            id: "history",
            label: "Who did what",
            content: (
              <Timeline
                items={doc.log.map((l, i) => ({
                  id: `${l.at}-${i}`,
                  title: l.action,
                  at: l.at,
                  meta: l.by,
                }))}
              />
            ),
          },
          ...(extraction
            ? [
                {
                  id: "extracted",
                  label: "Extracted details",
                  content: extraction,
                },
              ]
            : []),
        ]}
      />
      {dialog === "replace" ? (
        <ReplaceDialog
          doc={doc}
          onClose={() => {
            setDialog(null);
            setShown(undefined);
          }}
        />
      ) : null}
      {dialog === "edit" ? (
        <FormDialog
          open
          onClose={() => setDialog(null)}
          title="Edit document details"
          description="The file itself is not changed."
          submitLabel="Save details"
          initial={{
            name: doc.name,
            category: doc.category,
            description: doc.description ?? "",
            expiresAt: doc.expiresAt?.slice(0, 10) ?? "",
          }}
          fields={[
            { name: "name", label: "Document name" },
            {
              name: "category",
              label: "Category",
              type: "select",
              options: documentGroups,
            },
            {
              name: "expiresAt",
              label: "Expiry date",
              type: "date",
              optional: true,
            },
            {
              name: "description",
              label: "Description",
              type: "textarea",
              optional: true,
            },
          ]}
          onSubmit={async (v) => {
            await change(
              {
                name: String(v.name),
                category: String(v.category),
                description: String(v.description) || undefined,
                expiresAt: v.expiresAt
                  ? fromDhakaInput(String(v.expiresAt))
                  : undefined,
              },
              "Edited details",
              "Details saved",
            );
          }}
        />
      ) : null}
      <ConfirmDialog
        open={!!verdict}
        onClose={() => setVerdict(null)}
        title={verdict ?? ""}
        text="Say what the client has to fix. It is saved as a note."
        confirmLabel={`Mark ${verdict?.toLowerCase() ?? ""}`}
        reason
        onConfirm={(why) => review(verdict as ReviewStatus, why)}
      />
    </div>
  );
}

export function DocumentDialog({
  doc,
  onClose,
}: {
  doc: CrmDocument;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onClose={onClose}
      title={doc.name}
      description={doc.category}
      wide
    >
      <DocumentBody key={doc.id} doc={doc} />
    </Dialog>
  );
}
