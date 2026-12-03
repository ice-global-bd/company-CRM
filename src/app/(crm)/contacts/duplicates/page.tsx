import type { Metadata } from "next";
import { Duplicates } from "@/features/leads/contacts";

export const metadata: Metadata = { title: "Duplicate review" };

export default function Page() {
  return <Duplicates />;
}
