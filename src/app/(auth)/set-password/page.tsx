import type { Metadata } from "next";
import { SetPassword } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "Choose a password" };

export default function Page() {
  return <SetPassword />;
}
