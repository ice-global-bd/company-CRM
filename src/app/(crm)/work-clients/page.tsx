import type { Metadata } from "next";
import { WorkClients } from "@/features/leads/client-lists";

export const metadata: Metadata = { title: "Work visa clients" };

export default function Page() {
  return <WorkClients />;
}
