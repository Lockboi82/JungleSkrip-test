import { Link } from "@tanstack/react-router";
import { formatMoney } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { PageHead } from "./bits";
import { WalletDesk } from "./live";

export function DeskPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  if (!bundle) return null;
  const totals = new Map<string, number>();
  for (const txn of bundle.txns) {
    totals.set(txn.currency, (totals.get(txn.currency) ?? 0) + txn.amountCents);
  }
  const agent = bundle.agents.find((item) => item.active);
  return (
    <div className="grid gap-4">
      <PageHead title={tr("deskTitle")} lead={tr("deskLead")} />
      <div className="flex flex-wrap gap-2">
        <Link to="/mail" className="btn btn-primary">
          {tr("liveOpenMail")}
        </Link>
        <Link to="/money" className="btn btn-primary">
          {tr("liveMoveTitle")}
        </Link>
        <Link to="/legal" className="btn">
          {tr("capTitle")}
        </Link>
      </div>
      <p className="text-sm text-muted">{tr("deskKicker")}</p>
      <WalletDesk />
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="card sm:col-span-1">
          <h2 className="display text-xl">{tr("history")}</h2>
          <div className="mt-3 grid gap-1">
            {[...totals.entries()].map(([currency, cents]) => (
              <p key={currency} className="text-2xl tabular-nums">
                {formatMoney(cents, currency, lang)}
              </p>
            ))}
            {totals.size === 0 ? <p className="text-muted">{tr("hidden")}</p> : null}
          </div>
          <Link to="/money" className="btn mt-4 w-full">
            {tr("navMoney")}
          </Link>
        </article>
        <article className="card">
          <h2 className="display text-xl">{tr("recent")}</h2>
          <ul className="mt-3 grid gap-2">
            {bundle.mail.slice(0, 3).map((item) => (
              <li key={item.id} className="text-sm">
                {item.redacted ? tr("hidden") : item.subject}
              </li>
            ))}
            {bundle.mail.length === 0 ? <li className="text-muted">{tr("emptyMail")}</li> : null}
          </ul>
          <Link to="/mail" className="btn mt-4 w-full">
            {tr("navMail")}
          </Link>
        </article>
        <article className="card">
          <h2 className="display text-xl">{tr("due")}</h2>
          <ul className="mt-3 grid gap-2">
            {bundle.subs.slice(0, 3).map((item) => (
              <li key={item.id} className="text-sm">
                <span className="block">{item.name}</span>
                <span className="tabular-nums text-muted">
                  {formatMoney(item.amountCents, item.currency, lang)} · {item.nextOn}
                </span>
              </li>
            ))}
            {bundle.subs.length === 0 ? <li className="text-muted">{tr("emptySubs")}</li> : null}
          </ul>
          <Link to="/subs" className="btn mt-4 w-full">
            {tr("navSubs")}
          </Link>
        </article>
      </section>
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{tr("navAgents")}</p>
          <p className="display text-2xl">{agent?.name ?? tr("skripName")}</p>
          <p className="text-sm text-muted">{tr("noAgent")}</p>
        </div>
        <Link to="/agents" className="btn btn-primary">
          {tr("askSkrip")}
        </Link>
      </section>
    </div>
  );
}
