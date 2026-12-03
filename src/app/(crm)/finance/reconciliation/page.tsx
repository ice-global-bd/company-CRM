import type { Metadata } from "next";
import { Reconciliation } from "@/features/finance/ledger-views";

export const metadata: Metadata = { title: "Reconciliation" };

export default function Page() {
  return <Reconciliation />;
}
