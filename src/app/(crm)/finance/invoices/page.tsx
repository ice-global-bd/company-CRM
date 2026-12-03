import type { Metadata } from "next";
import { Invoices } from "@/features/finance/invoices";

export const metadata: Metadata = { title: "Invoices & receipts" };

export default function Page() {
  return <Invoices />;
}
