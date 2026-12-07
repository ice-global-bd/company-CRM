"use client";
import Link from "next/link";
import { Card, Notice, PageHeader } from "@/components/ui/card";
import { DataState, NotFoundState } from "@/components/ui/states";
import { useList } from "@/data";
import { DocumentBody } from "@/features/clients/document-panel";
import { leadName } from "@/features/shared/lookups";

export function DocumentReview({ id }: { id: string }) {
  const documents = useList("documents");
  const leads = useList("leads");
  return (
    <DataState queries={[documents, leads]}>
      {(rows, people) => {
        const doc = rows.find((d) => d.id === id);
        if (!doc) return <NotFoundState what="Document" />;
        return (
          <>
            <nav aria-label="Breadcrumb" className="text-[0.8125rem]">
              <Link
                href={
                  doc.clientId
                    ? `/clients/${doc.clientId}`
                    : `/leads/${doc.leadId}`
                }
                className="font-semibold text-navy underline"
              >
                {leadName(people, doc.leadId)}
              </Link>{" "}
              / {doc.name}
            </nav>
            <PageHeader title={doc.name} subtitle={doc.category} />
            <Notice>
              Personal document, restricted. Not part of the shared knowledge
              base.
            </Notice>
            <Card title="Document">
              <DocumentBody key={doc.id} doc={doc} />
            </Card>
          </>
        );
      }}
    </DataState>
  );
}
