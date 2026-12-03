import type { Metadata } from "next";
import { DocumentReview } from "@/features/documents/document-review";

export const metadata: Metadata = { title: "Document review" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DocumentReview id={id} />;
}
