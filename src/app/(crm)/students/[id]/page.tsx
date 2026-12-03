import type { Metadata } from "next";
import { StudentPage } from "@/features/leads/lead-detail";

export const metadata: Metadata = { title: "Student" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentPage id={id} />;
}
