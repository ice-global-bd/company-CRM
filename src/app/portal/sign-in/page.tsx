import type { Metadata } from "next";
import { PortalSignIn } from "@/features/portal/screens";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <PortalSignIn />;
}
