import type { Metadata } from "next";
import { Expenses } from "@/features/finance/expenses";

export const metadata: Metadata = { title: "Office spending" };

export default function Page() {
  return <Expenses />;
}
