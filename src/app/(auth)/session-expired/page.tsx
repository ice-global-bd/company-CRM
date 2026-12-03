import type { Metadata } from "next";
import { SessionExpired } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "Session expired" };

export default function Page() {
  return <SessionExpired />;
}
