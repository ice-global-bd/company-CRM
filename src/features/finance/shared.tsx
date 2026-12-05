import { BookLock, Lock } from "lucide-react";
import { Notice } from "@/components/ui/card";
import { isLive } from "@/config/env";
import { accountingSource } from "@/config/lists";

export function SourceNote() {
  return (
    <Notice tone="neutral" icon={BookLock}>
      {isLive ? "No accounting system is connected" : accountingSource}. A CRM
      figure is not a set of books. Posted records cannot be edited or deleted,
      only corrected or reversed.
    </Notice>
  );
}

export const ClosedPeriod = () =>
  isLive ? null : (
    <Notice tone="info" icon={Lock}>
      Periods before this month are closed (demo). Closed records are locked.
    </Notice>
  );
