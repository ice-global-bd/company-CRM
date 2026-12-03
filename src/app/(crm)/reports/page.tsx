import type { Metadata } from "next";
import { ReportIndex } from "@/features/reports/reports";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return <ReportIndex />;
}
