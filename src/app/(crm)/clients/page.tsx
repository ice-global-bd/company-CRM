import type { Metadata } from "next";
import { ClientList } from "@/features/clients/client-list";

export const metadata: Metadata = { title: "Clients" };

export default function Page() {
  return <ClientList />;
}
