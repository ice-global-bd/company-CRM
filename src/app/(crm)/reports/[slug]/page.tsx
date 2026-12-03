import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/report-page";

export const metadata: Metadata = { title: "Report" };

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ReportPage slug={slug} />;
}
