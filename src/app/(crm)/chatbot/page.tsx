import type { Metadata } from "next";
import { ChatbotSettings } from "@/features/chatbot/chatbot-settings";

export const metadata: Metadata = { title: "Chatbot settings" };

export default function Page() {
  return <ChatbotSettings />;
}
