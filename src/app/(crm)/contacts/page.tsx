import type { Metadata } from "next";
import { Contacts } from "@/features/leads/contacts";

export const metadata: Metadata = { title: "Contacts" };

export default function Page() {
  return <Contacts />;
}
