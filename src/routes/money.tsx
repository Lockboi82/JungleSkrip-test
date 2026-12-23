import { createFileRoute } from "@tanstack/react-router";
import { MoneyPage } from "@/components/money-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/money")({
  head: () => ({ meta: [{ title: "Ledger · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <MoneyPage />
    </Shell>
  ),
});
