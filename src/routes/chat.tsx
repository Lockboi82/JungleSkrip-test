import { createFileRoute } from "@tanstack/react-router";
import { ChatPage } from "@/components/chat-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/chat")({
  head: () => ({ meta: [{ title: "Messages · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <ChatPage />
    </Shell>
  ),
});
