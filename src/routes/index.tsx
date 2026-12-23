import { createFileRoute } from "@tanstack/react-router";
import { DeskPage } from "@/components/desk-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/")({
  component: () => (
    <Shell>
      <DeskPage />
    </Shell>
  ),
});
