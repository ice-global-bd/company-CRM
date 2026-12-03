import type { Metadata } from "next";
import { Verify } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "Second factor" };

export default function Page() {
  return <Verify />;
}
