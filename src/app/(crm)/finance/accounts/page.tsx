import type { Metadata } from "next";
import { ClientAccounts } from "@/features/finance/ledger-views";

export const metadata: Metadata = { title: "Money by client" };

export default function Page() {
  return <ClientAccounts />;
}
