import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { SubsPage } from "@/components/subs-page";

export const Route = createFileRoute("/subs")({
  head: () => ({ meta: [{ title: "Subscriptions · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <SubsPage />
    </Shell>
  ),
});
