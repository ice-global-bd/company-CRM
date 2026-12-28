import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PageSlide } from "@/components/shell/page-slide";
import { SessionGate } from "@/components/shell/session-gate";

export default function CrmLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGate>
      <PageSlide />
      <AppShell>{children}</AppShell>
    </SessionGate>
  );
}
