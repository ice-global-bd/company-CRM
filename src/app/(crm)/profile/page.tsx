import type { Metadata } from "next";
import { Profile } from "@/features/admin/profile";

export const metadata: Metadata = { title: "My profile" };

export default function Page() {
  return <Profile />;
}
