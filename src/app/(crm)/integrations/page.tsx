import type { Metadata } from "next";
import { Integrations } from "@/features/integrations/integrations";

export const metadata: Metadata = { title: "Integrations & logs" };

export default function Page() {
  return <Integrations />;
}
