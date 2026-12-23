import { useState } from "react";
import { addAccount, deleteAccount, setAccountPermit, transfer } from "@/lib/desk/api";
import { formatMoney, formatWhen } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import type { AccountKind, Permit } from "@/lib/desk/types";
import { Consent, Field, Note, PageHead, ScopeFields, useAct } from "./bits";

const EMPTY_SCOPES = { read: true, edit: true, control: true };

const KIND_KEY = {
  personal: "kindPersonal",
  business: "kindBusiness",
  card: "kindCard",
} as const;

export function MoneyPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const [scopes, setScopes] = useState(EMPTY_SCOPES);
  const [form, setForm] = useState({
    name: "",
    kind: "business" as AccountKind,
    institution: "",
    last4: "",
    currency: "USD",
    opening: "0",
  });
  const [move, setMove] = useState({ fromId: "", toId: "", amount: "", memo: "" });
  const [ask, setAsk] = useState<null | "add" | "move" | { id: string; drop: boolean } | { permit: string }>(null);
  if (!bundle) return null;
  const controllable = bundle.accounts.filter((item) => item.control && item.balanceCents != null);

  return (
    <div className="grid gap-4">
      <PageHead title={tr("moneyTitle")} lead={tr("moneyLead")} />
      <section className="grid gap-3">
        <h2 className="display text-2xl">{tr("accounts")}</h2>
        {bundle.accounts.length === 0 ? <p className="text-muted">{tr("emptyAccounts")}</p> : null}
        {bundle.accounts.map((account) => (
          <article key={account.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="display text-2xl">{account.name}</h3>
                  {account.sample ? <span className="chip">{tr("sample")}</span> : null}
                </div>
                <p className="text-sm text-muted">
                  {tr(KIND_KEY[account.kind])}
                  {account.institution ? ` · ${account.institution}` : ""}
                  {account.last4 ? ` · •••• ${account.last4}` : ""}
                </p>
              </div>
              <p className="text-2xl tabular-nums">
                {account.balanceCents == null ? tr("hidden") : formatMoney(account.balanceCents, account.currency, lang)}
              </p>
            </div>
            <ul className="mt-2 grid gap-1 text-sm text-muted">
              <li>
                {tr("scopeRead")}: {account.read ? tr("on") : tr("off")}
              </li>
              <li>
                {tr("scopeEdit")}: {account.edit ? tr("on") : tr("off")}
              </li>
              <li>
                {tr("scopeControl")}: {account.control ? tr("on") : tr("off")}
              </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setScopes({ read: account.read, edit: account.edit, control: account.control });
                  setAsk({ permit: account.id });
                }}
              >
                {tr("changePermit")}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setAsk({ id: account.id, drop: (account.balanceCents ?? 0) > 0 })}
              >
                {tr("remove")}
              </button>
            </div>
          </article>
        ))}
      </section>

      <form
        className="card grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setAsk("add");
        }}
      >
        <h2 className="display text-2xl">{tr("add")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("accountName")}>
            <input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label={tr("kind")}>
            <select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as AccountKind })}>
              <option value="personal">{tr("kindPersonal")}</option>
              <option value="business">{tr("kindBusiness")}</option>
              <option value="card">{tr("kindCard")}</option>
            </select>
          </Field>
          <Field label={tr("institution")}>
            <input className="field" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
          </Field>
          <Field label={tr("last4")}>
            <input className="field" inputMode="numeric" maxLength={4} value={form.last4} placeholder="4242" onChange={(e) => setForm({ ...form, last4: e.target.value })} />
          </Field>
          <Field label={tr("currency")}>
            <select className="field" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
              {["USD", "EUR", "GBP", "CAD", "AUD", "MXN", "BRL", "INR"].map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </Field>
          <Field label={tr("balance")}>
            <input className="field tabular-nums" inputMode="decimal" value={form.opening} onChange={(e) => setForm({ ...form, opening: e.target.value })} />
          </Field>
        </div>
        <p className="text-sm text-muted">{tr("last4Hint")}</p>
        <ScopeFields value={scopes} onChange={setScopes} />
        <Note>{act.error}</Note>
        <button className="btn btn-primary" type="submit">
          {tr("add")}
        </button>
      </form>

      <form
        className="card grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setAsk("move");
        }}
      >
        <h2 className="display text-2xl">{tr("transfer")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("from")}>
            <select className="field" required value={move.fromId} onChange={(e) => setMove({ ...move, fromId: e.target.value })}>
              <option value="">{tr("from")}</option>
              {controllable.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("to")}>
            <select className="field" required value={move.toId} onChange={(e) => setMove({ ...move, toId: e.target.value })}>
              <option value="">{tr("to")}</option>
              {controllable.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("amount")}>
            <input className="field tabular-nums" required inputMode="decimal" value={move.amount} onChange={(e) => setMove({ ...move, amount: e.target.value })} />
          </Field>
          <Field label={tr("memo")}>
            <input className="field" value={move.memo} onChange={(e) => setMove({ ...move, memo: e.target.value })} />
          </Field>
        </div>
        <button className="btn btn-primary" type="submit" disabled={controllable.length < 2}>
          {tr("transfer")}
        </button>
      </form>

      <section>
        <h2 className="display mb-3 text-2xl">{tr("history")}</h2>
        {bundle.txns.length === 0 ? <p className="text-muted">{tr("emptyTxns")}</p> : null}
        <ul className="grid gap-2">
          {bundle.txns.map((txn) => (
            <li key={txn.id} className="card flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p>
                  {txn.fromName} → {txn.toName}
                </p>
                <p className="text-sm text-muted">
                  {txn.memo || tr("keptLocal")} · {formatWhen(txn.createdAt, lang)}
                </p>
              </div>
              <p className="tabular-nums">{formatMoney(txn.amountCents, txn.currency, lang)}</p>
            </li>
          ))}
        </ul>
      </section>

      <Consent
        open={ask === "add"}
        title={tr("permissionTitle")}
        body={tr("permissionBody")}
        confirmLabel={tr("acceptPermit")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() =>
          void act.run(async () => {
            await addAccount({ data: { ...form, permit: { ...scopes, accepted: true } satisfies Permit } });
            setForm({ ...form, name: "", institution: "", last4: "", opening: "0" });
            setAsk(null);
          })
        }
      />
      <Consent
        open={ask === "move"}
        title={tr("transferConfirmTitle")}
        body={`${tr("transferConfirmBody")} ${move.amount}`}
        confirmLabel={tr("confirm")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() =>
          void act.run(async () => {
            await transfer({ data: { ...move, accepted: true } });
            setMove({ ...move, amount: "", memo: "" });
            setAsk(null);
          })
        }
      />
      <Consent
        open={!!ask && typeof ask === "object" && "permit" in ask}
        title={tr("changePermit")}
        body={tr("permissionBody")}
        confirmLabel={tr("acceptPermit")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          if (!ask || typeof ask !== "object" || !("permit" in ask)) return;
          const id = ask.permit;
          void act.run(async () => {
            await setAccountPermit({ data: { id, permit: { ...scopes, accepted: true } } });
            setAsk(null);
          });
        }}
      >
        <div className="mt-3">
          <ScopeFields value={scopes} onChange={setScopes} />
        </div>
      </Consent>
      <Consent
        open={!!ask && typeof ask === "object" && "id" in ask}
        title={tr("remove")}
        body={ask && typeof ask === "object" && "drop" in ask && ask.drop ? tr("dangerous") : tr("remove")}
        confirmLabel={tr("dropFunds")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          if (!ask || typeof ask !== "object" || !("id" in ask)) return;
          const current = ask;
          void act.run(async () => {
            await deleteAccount({ data: { id: current.id, accepted: true, drop: current.drop } });
            setAsk(null);
          });
        }}
      />
    </div>
  );
}
