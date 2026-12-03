import type { Metadata } from "next";
import { ClientAccounts } from "@/features/finance/ledger-views";

export const metadata: Metadata = { title: "Client accounts" };

export default function Page() {
  return <ClientAccounts />;
}
