import type { Metadata } from "next";
import { Tasks } from "@/features/tasks/tasks";

export const metadata: Metadata = { title: "Tasks & follow-up" };

export default function Page() {
  return <Tasks />;
}
