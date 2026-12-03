import type { Metadata } from "next";
import { Recover } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "Recover access" };

export default function Page() {
  return <Recover />;
}
