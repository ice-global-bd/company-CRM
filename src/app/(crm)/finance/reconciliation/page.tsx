import type { Metadata } from "next";
import { Reconciliation } from "@/features/finance/ledger-views";

export const metadata: Metadata = { title: "Bank check" };

export default function Page() {
  return <Reconciliation />;
}
