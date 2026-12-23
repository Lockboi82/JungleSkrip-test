import { createFileRoute } from "@tanstack/react-router";
import { LinksPage } from "@/components/links-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/links")({
  head: () => ({ meta: [{ title: "Platforms · JungleSkrip" }] }),
  component: () => (
    <Shell>
      <LinksPage />
    </Shell>
  ),
});
