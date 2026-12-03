import type { Metadata } from "next";
import { Knowledge } from "@/features/knowledge/knowledge";

export const metadata: Metadata = { title: "Knowledge base" };

export default function Page() {
  return <Knowledge />;
}
