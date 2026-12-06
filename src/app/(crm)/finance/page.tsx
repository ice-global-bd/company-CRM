import type { Metadata } from "next";
import { CashFlow } from "@/features/finance/cash-flow";

export const metadata: Metadata = { title: "Money overview" };

export default function Page() {
  return <CashFlow />;
}
