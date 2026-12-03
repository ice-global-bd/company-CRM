import type { Metadata } from "next";
import { Requirements } from "@/features/clients/requirements";

export const metadata: Metadata = { title: "Visa requirements" };

export default function Page() {
  return <Requirements />;
}
