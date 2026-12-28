import { Lock } from "lucide-react";
import { Notice } from "@/components/ui/card";
import { isLive } from "@/config/env";
import { WordGuide } from "./words";

/** Shown at the top of every money page: where the figures come from, and a word list. */
export function SourceNote() {
  return (
    <WordGuide>
      These figures come from records in the CRM. They are not your official
      accounts, and no accounting software is connected yet. Money records are
      never deleted: a mistake is fixed by adding a correction.
    </WordGuide>
  );
}

export const ClosedPeriod = () =>
  isLive ? null : (
    <Notice tone="info" icon={Lock}>
      Earlier months are locked, so their records cannot be changed (sample).
    </Notice>
  );
