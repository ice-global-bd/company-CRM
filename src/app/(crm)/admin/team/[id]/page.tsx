import type { Metadata } from "next";
import { StaffProfile } from "@/features/admin/staff-profile";

export const metadata: Metadata = { title: "Staff profile" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StaffProfile id={id} />;
}
