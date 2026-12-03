import { BookLock, Lock } from "lucide-react";
import { Notice } from "@/components/ui/card";
import { accountingSource } from "@/config/lists";

export function SourceNote() {
  return (
    <Notice tone="neutral" icon={BookLock}>
      {accountingSource}. A CRM figure is not a set of books. Posted records
      cannot be edited or deleted, only corrected or reversed.
    </Notice>
  );
}

export const ClosedPeriod = () => (
  <Notice tone="info" icon={Lock}>
    Periods before this month are closed (demo). Closed records are locked.
  </Notice>
);
