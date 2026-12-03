"use client";
import { Download, Eye, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { DataState } from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { documentCategories } from "@/config/lists";
import { useList, useSave } from "@/data";
import { usePreferences } from "@/data/preferences";
import type { CrmDocument, Lead } from "@/data/types";
import {
  leadName,
  leadOptions,
  useScopedLeads,
} from "@/features/shared/lookups";
import { formatDate } from "@/lib/format";

export const mockDownload = (name: string) =>
  toast(
    `No file to download: “${name}” is a mock record. Storage comes with the backend.`,
  );

function UploadDialog({ onClose }: { onClose: () => void }) {
  const leads = useScopedLeads();
  const save = useSave("documents");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Upload document (mock)"
      submitLabel="Add reference"
      fields={[
        {
          name: "leadId",
          label: "Client",
          type: "select",
          options: leadOptions(leads.data),
        },
        {
          name: "category",
          label: "Category",
          type: "select",
          options: documentCategories,
        },
        { name: "file", label: "File", type: "file" },
      ]}
      onSubmit={async (v) => {
        const name = String(v.file);
        const extension = name.split(".").pop()?.toLowerCase() ?? "";
        const type =
          extension === "pdf" ? "pdf" : extension === "docx" ? "docx" : "image";
        const supported = ["pdf", "docx", "jpg", "jpeg", "png"].includes(
          extension,
        );
        await withToast(
          save.mutateAsync({
            create: {
              leadId: String(v.leadId),
              category: String(v.category),
              name,
              type,
              sizeKb: 0,
              status: supported ? "Uploaded" : "Unsupported file",
              verification: "Unverified",
              uploadedAt: new Date().toISOString(),
              uploadedBy: "You",
              uploadedVia: "Staff upload (mock)",
            },
          }),
          "Reference added; no file was uploaded",
        );
      }}
    />
  );
}

export function Documents() {
  const router = useRouter();
  const documents = useList("documents");
  const leads = useScopedLeads();
  const { role } = usePreferences();
  const [uploading, setUploading] = useState(false);
  const columns = (people: Lead[]): Column<CrmDocument>[] => [
    { id: "name", header: "File", value: (d) => d.name },
    {
      id: "client",
      header: "Client",
      value: (d) => leadName(people, d.leadId),
    },
    {
      id: "category",
      header: "Category",
      value: (d) => d.category,
      filter: true,
    },
    {
      id: "status",
      header: "Status",
      value: (d) => d.status,
      cell: (d) => <StatusBadge status={d.status} />,
      filter: true,
    },
    {
      id: "verification",
      header: "Verification",
      value: (d) => d.verification,
      cell: (d) => <StatusBadge status={d.verification} />,
      filter: true,
    },
    {
      id: "date",
      header: "Upload date",
      value: (d) => d.uploadedAt,
      cell: (d) => formatDate(d.uploadedAt),
    },
    { id: "by", header: "Uploaded by", value: (d) => d.uploadedBy },
    {
      id: "size",
      header: "Size (KB)",
      value: (d) => d.sizeKb,
      align: "right",
      hidden: true,
    },
    {
      id: "via",
      header: "Uploaded via",
      value: (d) => d.uploadedVia,
      hidden: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Documents"
        subtitle="Client documents, categories and verification."
        actions={
          role === "finance" ? null : (
            <Button
              variant="primary"
              icon={Upload}
              onClick={() => setUploading(true)}
            >
              Upload document
            </Button>
          )
        }
      />
      <Notice tone="warning">
        Mock documents only. Nothing is uploaded or stored. Personal documents
        are not part of the shared knowledge base.
      </Notice>
      <DataState queries={[documents, leads]}>
        {(rows, people) => (
          <DataTable
            label="documents"
            rows={rows.filter((d) => people.some((l) => l.id === d.leadId))}
            columns={columns(people)}
            onOpen={(d) => router.push(`/documents/${d.id}`)}
            rowActions={(d) => (
              <span className="inline-flex">
                <IconButton
                  label={`Preview ${d.name}`}
                  icon={Eye}
                  onClick={() => router.push(`/documents/${d.id}`)}
                />
                <IconButton
                  label={`Download ${d.name}`}
                  icon={Download}
                  onClick={() => mockDownload(d.name)}
                />
              </span>
            )}
          />
        )}
      </DataState>
      {uploading ? <UploadDialog onClose={() => setUploading(false)} /> : null}
    </>
  );
}
