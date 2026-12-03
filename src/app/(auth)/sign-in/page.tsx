import type { Metadata } from "next";
import { SignIn } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <SignIn />;
}
