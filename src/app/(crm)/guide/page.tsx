import type { Metadata } from "next";
import { Guide } from "@/features/guide/guide";

export const metadata: Metadata = { title: "How to use" };

export default function Page() {
  return <Guide />;
}
