import type { Metadata } from "next";
import { PortalSetPassword } from "@/features/portal/screens";

export const metadata: Metadata = { title: "Choose your password" };

export default function Page() {
  return <PortalSetPassword />;
}
