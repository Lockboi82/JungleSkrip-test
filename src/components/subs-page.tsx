import { useState } from "react";
import { addSub, deleteSub } from "@/lib/desk/api";
import { formatMoney } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { Field, Note, PageHead, useAct } from "./bits";

export function SubsPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    connectorId: "",
    name: "",
    amount: "",
    currency: "USD",
    cadence: "monthly",
    nextOn: "",
  });
  if (!bundle) return null;
  const connectors = bundle.connectors.filter((item) => item.category === "sub");
  return (
    <div className="grid gap-4">
      <PageHead title={tr("subsTitle")} lead={tr("subsLead")} />
      <button type="button" className="btn btn-primary w-fit" onClick={() => setOpen((v) => !v)}>
        {tr("newSub")}
      </button>
      {open ? (
        connectors.length === 0 ? (
          <p className="card text-muted">{tr("connectFirst")}</p>
        ) : (
          <form
            className="card grid gap-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              void act.run(async () => {
                await addSub({ data: form });
                setOpen(false);
                setForm({ ...form, name: "", amount: "", nextOn: "" });
              });
            }}
          >
            <Field label={tr("pickConnector")}>
              <select className="field" required value={form.connectorId} onChange={(e) => setForm({ ...form, connectorId: e.target.value })}>
                <option value="">{tr("pickConnector")}</option>
                {connectors.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.platform}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr("newSub")}>
              <input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label={tr("amount")}>
              <input className="field" required inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label={tr("currency")}>
              <select className="field" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {["USD", "EUR", "GBP", "CAD", "AUD", "MXN", "BRL", "INR"].map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </Field>
            <Field label={tr("cadence")}>
              <select className="field" value={form.cadence} onChange={(e) => setForm({ ...form, cadence: e.target.value })}>
                <option value="monthly">{tr("cadenceMonthly")}</option>
                <option value="yearly">{tr("cadenceYearly")}</option>
              </select>
            </Field>
            <Field label={tr("nextDate")}>
              <input className="field" required type="date" value={form.nextOn} onChange={(e) => setForm({ ...form, nextOn: e.target.value })} />
            </Field>
            <button className="btn btn-primary sm:col-span-2" type="submit" disabled={act.pending}>
              {tr("save")}
            </button>
          </form>
        )
      ) : null}
      <Note>{act.error}</Note>
      {bundle.subs.length === 0 ? <p className="text-muted">{tr("emptySubs")}</p> : null}
      <ul className="grid gap-3">
        {bundle.subs.map((item) => (
          <li key={item.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="display text-2xl">{item.name}</h2>
                {item.sample ? <span className="chip">{tr("sample")}</span> : null}
              </div>
              <p className="text-sm text-muted">
                {item.cadence === "yearly" ? tr("cadenceYearly") : tr("cadenceMonthly")} · {item.nextOn}
              </p>
            </div>
            <div className="text-end">
              <p className="text-xl tabular-nums">{formatMoney(item.amountCents, item.currency, lang)}</p>
              <button type="button" className="btn btn-danger mt-2" onClick={() => void act.run(() => deleteSub({ data: { id: item.id } }))}>
                {tr("delete")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
