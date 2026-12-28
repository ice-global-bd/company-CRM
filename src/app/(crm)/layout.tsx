import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PageSlide } from "@/components/shell/page-slide";
import { SessionGate } from "@/components/shell/session-gate";
import { SwitchMotion } from "@/components/shell/switch-motion";

export default function CrmLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGate>
      <PageSlide />
      <SwitchMotion />
      <AppShell>{children}</AppShell>
    </SessionGate>
  );
}
