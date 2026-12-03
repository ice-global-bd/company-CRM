import type { Metadata } from "next";
import { Handoffs } from "@/features/inbox/handoffs";

export const metadata: Metadata = { title: "Handoffs" };

export default function Page() {
  return <Handoffs />;
}
