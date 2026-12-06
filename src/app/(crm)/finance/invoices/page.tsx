import type { Metadata } from "next";
import { Invoices } from "@/features/finance/invoices";

export const metadata: Metadata = { title: "Bills & receipts" };

export default function Page() {
  return <Invoices />;
}
