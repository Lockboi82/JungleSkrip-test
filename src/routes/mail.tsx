import { createFileRoute } from "@tanstack/react-router";
import { MailPage } from "@/components/mail-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/mail")({
  head: () => ({ meta: [{ title: "Mail · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <MailPage />
    </Shell>
  ),
});
