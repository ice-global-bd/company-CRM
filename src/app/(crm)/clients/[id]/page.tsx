import type { Metadata } from "next";
import { ClientProfile } from "@/features/clients/client-profile";

export const metadata: Metadata = { title: "Client" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientProfile id={id} />;
}
