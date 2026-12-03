import type { Metadata } from "next";
import { NoAccess } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "No access" };

export default function Page() {
  return <NoAccess />;
}
