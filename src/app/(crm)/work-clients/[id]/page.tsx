import type { Metadata } from "next";
import { WorkClientPage } from "@/features/leads/lead-detail";

export const metadata: Metadata = { title: "Work visa client" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkClientPage id={id} />;
}
