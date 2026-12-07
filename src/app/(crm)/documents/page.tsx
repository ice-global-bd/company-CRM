import type { Metadata } from "next";
import { Documents } from "@/features/documents/documents";

export const metadata: Metadata = { title: "All client files" };

export default function Page() {
  return <Documents />;
}
