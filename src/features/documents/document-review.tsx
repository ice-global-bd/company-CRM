"use client";
import { Download, Lock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, OriginBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, DetailList, Notice, PageHeader } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { DataState, NotFoundState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { useList, useSave } from "@/data";
import type { CrmDocument, ExtractedField } from "@/data/types";
import { leadName } from "@/features/shared/lookups";
import { formatDateTime } from "@/lib/format";
import { mockDownload } from "./documents";

function Preview({ doc }: { doc: CrmDocument }) {
  if (doc.type === "docx" || doc.status === "Unsupported file") {
    return (
      <p className="rounded-card bg-light p-8 text-center text-ink-2">
        Preview is not supported for this file type. Download will be available
        once storage exists.
      </p>
    );
  }
  return (
    <figure className="rounded-card bg-neutral-bg p-3 md:p-5">
      <figcaption className="mb-2 text-center text-xs text-ink-2">
        Mock {doc.type === "pdf" ? "PDF" : "image"} preview · page 1 of 1
      </figcaption>
      <div
        data-theme="light"
        className="mx-auto aspect-[3/4] max-w-sm space-y-3 bg-surface p-6 shadow-card"
        aria-hidden
      >
        <p className="text-center text-lg font-bold text-navy">
          SAMPLE DOCUMENT
        </p>
        <p className="text-center text-xs text-ink-2">
          {doc.category} · fictional content
        </p>
        {[90, 70, 85, 40, 95, 60, 80, 50, 75].map((w) => (
          <span
            key={w}
            className="block h-2 bg-neutral-bg"
            style={{ width: `${w}%` }}
          />
        ))}
      </div>
    </figure>
  );
}

export function DocumentReview({ id }: { id: string }) {
  const documents = useList("documents");
  const leads = useList("leads");
  const save = useSave("documents");
  const [correcting, setCorrecting] = useState<ExtractedField | null>(null);
  return (
    <DataState queries={[documents, leads]}>
      {(rows, people) => {
        const doc = rows.find((d) => d.id === id);
        if (!doc) return <NotFoundState what="Document" />;
        const update = (patch: Partial<CrmDocument>, message: string) =>
          withToast(save.mutateAsync({ id: doc.id, patch }), message).catch(
            () => {},
          );
        const setField = (
          fieldId: string,
          patch: Partial<ExtractedField>,
          message: string,
        ) =>
          update(
            {
              extracted: doc.extracted?.map((f) =>
                f.id === fieldId ? { ...f, ...patch } : f,
              ),
            },
            message,
          );
        const allReviewed = doc.extracted?.every((f) => f.state !== "Pending");
        return (
          <>
            <nav aria-label="Breadcrumb" className="text-[13px]">
              <Link
                href="/documents"
                className="font-semibold text-navy underline"
              >
                Documents
              </Link>{" "}
              / {doc.name}
            </nav>
            <PageHeader
              eyebrow={doc.category}
              title={doc.name}
              subtitle={leadName(people, doc.leadId)}
              actions={
                <>
                  <Button
                    icon={Download}
                    onClick={() => mockDownload(doc.name)}
                  >
                    Download
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void update(
                        { verification: "Verified", status: "Confirmed" },
                        "Document verified",
                      )
                    }
                  >
                    Verify
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() =>
                      void update(
                        { verification: "Rejected" },
                        "Document rejected",
                      )
                    }
                  >
                    Reject
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void update(
                        { status: "New file requested" },
                        "New file requested",
                      )
                    }
                  >
                    Request new file
                  </Button>
                </>
              }
            />
            <Notice icon={Lock}>
              Personal document — not part of the shared knowledge base.
              Restricted access.
            </Notice>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <Card
                title="Document"
                action={<StatusBadge status={doc.status} />}
              >
                <Preview doc={doc} />
                <div className="mt-3">
                  <DetailList
                    items={[
                      [
                        "Client",
                        <Link
                          key="l"
                          href={`/leads/${doc.leadId}`}
                          className="text-navy underline"
                        >
                          {leadName(people, doc.leadId)}
                        </Link>,
                      ],
                      [
                        "Verification",
                        <StatusBadge key="v" status={doc.verification} />,
                      ],
                      ["Uploaded", formatDateTime(doc.uploadedAt)],
                      ["Uploaded by", `${doc.uploadedBy} · ${doc.uploadedVia}`],
                    ]}
                  />
                </div>
              </Card>
              <Card
                title="Extracted profile"
                action={
                  allReviewed ? (
                    <Badge tone="success">All fields reviewed</Badge>
                  ) : null
                }
              >
                {doc.status === "Processing" ? (
                  <Notice>
                    Processing. Extracted fields will appear here.
                  </Notice>
                ) : null}
                {doc.status === "Extraction failed" ? (
                  <Notice tone="danger">
                    Extraction failed. Enter the details manually in the client
                    profile.
                  </Notice>
                ) : null}
                {doc.extracted ? (
                  <ul className="space-y-3">
                    {doc.extracted.map((f) => (
                      <li
                        key={f.id}
                        className="rounded-card border border-line-2 p-3"
                      >
                        <p className="text-xs font-semibold text-ink-2">
                          {f.section} · {f.label}
                        </p>
                        <p className="font-medium">{f.value}</p>
                        <p className="my-1 flex flex-wrap gap-2">
                          <OriginBadge
                            origin={
                              f.state === "Confirmed"
                                ? "staff_verified"
                                : "cv_extracted"
                            }
                          />
                          <Badge
                            tone={
                              f.confidence === "Low" ? "warning" : "neutral"
                            }
                          >
                            Confidence hint: {f.confidence}
                          </Badge>
                          {f.state === "Rejected" ? (
                            <Badge tone="danger">Rejected</Badge>
                          ) : null}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={f.state === "Confirmed"}
                            onClick={() =>
                              void setField(
                                f.id,
                                { state: "Confirmed" },
                                "Field confirmed",
                              )
                            }
                          >
                            Confirm
                          </Button>
                          <Button size="sm" onClick={() => setCorrecting(f)}>
                            Correct
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={f.state === "Rejected"}
                            onClick={() =>
                              void setField(
                                f.id,
                                { state: "Rejected" },
                                "Field rejected",
                              )
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-2">
                    No extracted fields for this document.
                  </p>
                )}
              </Card>
            </div>
            <Card title="Who viewed">
              <p className="text-[13px] text-ink-2">
                Demo Counsellor A (sample entry). Real access logging comes with
                the backend.
              </p>
            </Card>
            {correcting ? (
              <FormDialog
                open
                onClose={() => setCorrecting(null)}
                title={`Correct ${correcting.label.toLowerCase()}`}
                submitLabel="Save and confirm"
                initial={{ value: correcting.value }}
                fields={[
                  { name: "value", label: correcting.label, full: true },
                ]}
                onSubmit={async (v) => {
                  await setField(
                    correcting.id,
                    { value: String(v.value), state: "Confirmed" },
                    "Field corrected",
                  );
                }}
              />
            ) : null}
          </>
        );
      }}
    </DataState>
  );
}
