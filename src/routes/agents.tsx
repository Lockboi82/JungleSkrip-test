import { createFileRoute } from "@tanstack/react-router";
import { AgentsPage } from "@/components/agents-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/agents")({
  head: () => ({ meta: [{ title: "Agents · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <AgentsPage />
    </Shell>
  ),
});
