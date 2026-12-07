"use client";
import Link from "next/link";
import { NotFoundState, PermissionDenied } from "@/components/ui/states";
import { reports } from "./definitions";
import { ReportView, useVisibleReports } from "./reports";

export function ReportPage({ slug }: { slug: string }) {
  const report = reports.find((r) => r.slug === slug);
  const visible = useVisibleReports();
  if (!report) return <NotFoundState what="Report" />;
  if (!visible.some((r) => r.slug === slug)) return <PermissionDenied />;
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[0.8125rem]">
        <Link href="/reports" className="font-semibold text-navy underline">
          All reports
        </Link>{" "}
        / {report.title}
      </nav>
      <ReportView list={[report]} single />
    </>
  );
}
