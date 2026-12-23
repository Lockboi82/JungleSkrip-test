import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/legal")({
  head: () => ({ meta: [{ title: "Legal · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <LegalPage />
    </Shell>
  ),
});
