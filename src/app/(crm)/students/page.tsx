import type { Metadata } from "next";
import { Students } from "@/features/leads/client-lists";

export const metadata: Metadata = { title: "Students" };

export default function Page() {
  return <Students />;
}
