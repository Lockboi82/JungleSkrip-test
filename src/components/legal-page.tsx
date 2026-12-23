import { useT } from "@/lib/desk/store";
import { Logo, PageHead, Wordmark } from "./bits";

export function LegalPage() {
  const tr = useT();
  return (
    <div className="grid gap-4">
      <PageHead title={tr("legalTitle")} lead={tr("notABank")} />
      <article className="card grid gap-4">
        <div className="flex items-center gap-3">
          <Logo size={48} />
          <Wordmark />
        </div>
        <p>{tr("legalP1")}</p>
        <p>{tr("legalP2")}</p>
        <p>{tr("legalP3")}</p>
        <p>{tr("legalP4")}</p>
        <p>{tr("legalP5")}</p>
        <p className="text-sm text-muted">{tr("copyright")}</p>
      </article>
    </div>
  );
}
