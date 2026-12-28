"use client";
import { Download, Eye, FileArchive } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import { Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { isLive } from "@/config/env";
import { visaLabels } from "@/config/visa";
import { useList } from "@/data";
import type { CrmDocument } from "@/data/types";
import { DocumentDialog } from "@/features/clients/document-panel";
import {
  currentVersion,
  download,
  downloadZip,
} from "@/features/clients/files";
import { documentState, useClientViews } from "@/features/clients/model";
import { useCanOpenDocuments, useScopedLeads } from "@/features/shared/lookups";
import { formatDate } from "@/lib/format";

/** Every file across clients. Uploading happens inside a client's own profile, so files cannot be misfiled. */
export function Documents() {
  const canOpen = useCanOpenDocuments();
  const documents = useList("documents");
  const leads = useScopedLeads();
  const cases = useList("cases");
  const views = useClientViews();
  const [openId, setOpenId] = useState("");
  const [zipping, setZipping] = useState(false);
  return (
    <>
      <PageHeader
        title="All client files"
        subtitle="Every document across all clients you can see. Tick several to download them as one zip. To add one, open the client's Checklist & files tab."
        actions={
          <LinkButton href="/clients">
            Choose a client
          </LinkButton>
        }
      />
      <Notice>
        {!canOpen
          ? "Your role cannot open personal documents."
          : isLive
            ? "Personal documents. Every view and download of a file is recorded."
            : "Demo files are generated samples. Uploads stay in this browser tab until reload."}
      </Notice>
      <DataState queries={[documents, leads, cases, views]}>
        {(rows, people, caseRows) => {
          const visible = rows.filter((d) =>
            people.some((l) => l.id === d.leadId),
          );
          const client = (d: CrmDocument) =>
            people.find((l) => l.id === d.leadId)?.fullName ?? "—";
          const visa = (d: CrmDocument) => {
            const c = caseRows.find((x) => x.id === d.caseId);
            return c ? visaLabels[c.category] : "Lead file";
          };
          const columns: Column<CrmDocument>[] = [
            { id: "name", header: "Document", value: (d) => d.name },
            { id: "client", header: "Client", value: client, filter: true },
            { id: "visa", header: "Visa case", value: visa, filter: true },
            {
              id: "category",
              header: "Category",
              value: (d) => d.category,
              filter: true,
            },
            {
              id: "status",
              header: "Status",
              value: (d) => documentState(d).state,
              cell: (d) => {
                const { state, expiringSoon } = documentState(d);
                return expiringSoon ? (
                  <span className="flex gap-1">
                    <StatusBadge status={state} />
                    <StatusBadge status="Expiring soon" />
                  </span>
                ) : (
                  <StatusBadge status={state} />
                );
              },
              filter: true,
            },
            {
              id: "expiry",
              header: "Expires",
              value: (d) => d.expiresAt ?? "9",
              cell: (d) => (d.expiresAt ? formatDate(d.expiresAt) : "—"),
            },
            {
              id: "date",
              header: "Uploaded",
              value: (d) => d.uploadedAt,
              cell: (d) => formatDate(d.uploadedAt),
            },
            { id: "by", header: "Uploaded by", value: (d) => d.uploadedBy },
            {
              id: "version",
              header: "Version",
              value: (d) => currentVersion(d).n,
              align: "right",
              hidden: true,
            },
          ];
          const open = visible.find((d) => d.id === openId);
          return (
            <>
              <DataTable
                label="documents"
                rows={visible}
                columns={columns}
                onOpen={(d) => setOpenId(d.id)}
                bulkActions={(selected, clear) => (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={FileArchive}
                    loading={zipping}
                    onClick={() => {
                      setZipping(true);
                      const people = new Set(selected.map(client));
                      void downloadZip(
                        selected,
                        people.size === 1
                          ? `${[...people][0]} - documents`
                          : "Client documents",
                      )
                        .then((n) => n && clear())
                        .finally(() => setZipping(false));
                    }}
                  >
                    Download as zip
                  </Button>
                )}
                rowActions={(d) => (
                  <span className="inline-flex">
                    <IconButton
                      label={`Preview ${d.name}`}
                      icon={Eye}
                      onClick={() => setOpenId(d.id)}
                    />
                    <IconButton
                      label={`Download ${d.name}`}
                      icon={Download}
                      onClick={() => download(d, currentVersion(d))}
                    />
                  </span>
                )}
              />
              {open ? (
                <DocumentDialog doc={open} onClose={() => setOpenId("")} />
              ) : null}
            </>
          );
        }}
      </DataState>
    </>
  );
}
