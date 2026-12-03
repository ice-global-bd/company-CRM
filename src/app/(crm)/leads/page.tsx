import type { Metadata } from "next";
import { LeadWorkspace } from "@/features/leads/lead-workspace";

export const metadata: Metadata = { title: "Leads & clients" };

export default function Page() {
  return <LeadWorkspace />;
}
