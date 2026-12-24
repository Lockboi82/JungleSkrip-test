import { useState } from "react";
import { addConnector, deleteConnector, setConnectorPermit } from "@/lib/desk/api";
import { useDesk, useT } from "@/lib/desk/store";
import type { Category, Permit } from "@/lib/desk/types";
import { Consent, Field, Note, PageHead, ScopeFields, useAct } from "./bits";
import { PaySignIn, SignInBar } from "./live";

const CATS: { id: Category; key: "categoryMail" | "categoryBank" | "categoryChat" | "categorySub" }[] = [
  { id: "mail", key: "categoryMail" },
  { id: "bank", key: "categoryBank" },
  { id: "chat", key: "categoryChat" },
  { id: "sub", key: "categorySub" },
];

export function LinksPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const act = useAct();
  const [form, setForm] = useState({ platform: "", category: "mail" as Category, note: "" });
  const [scopes, setScopes] = useState({ read: true, edit: false, control: false });
  const [ask, setAsk] = useState<null | "add" | { id: string } | { permit: string }>(null);
  if (!bundle) return null;

  return (
    <div className="grid gap-4">
      <PageHead title={tr("linksTitle")} lead={tr("linksLead")} />
      <PaySignIn />
      <SignInBar />
      <form
        className="card grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setAsk("add");
        }}
      >
        <h2 className="display text-2xl">{tr("newLink")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("platform")}>
            <input
              className="field"
              required
              list="platforms"
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
            />
            <datalist id="platforms">
              {["Gmail", "Outlook", "iCloud", "WhatsApp", "iMessage", "SMS", "Slack", "Bank nickname", "Card nickname"].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </Field>
          <Field label={tr("category")}>
            <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
              {CATS.map((item) => (
                <option key={item.id} value={item.id}>
                  {tr(item.key)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={tr("note")}>
          <input className="field" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </Field>
        <ScopeFields value={scopes} onChange={setScopes} />
        <Note>{act.error}</Note>
        <button className="btn btn-primary" type="submit">
          {tr("add")}
        </button>
      </form>
      {bundle.connectors.length === 0 ? <p className="text-muted">{tr("emptyLinks")}</p> : null}
      <ul className="grid gap-3">
        {bundle.connectors.map((item) => (
          <li key={item.id} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="display text-2xl">{item.platform}</h2>
              {item.sample ? <span className="chip">{tr("sample")}</span> : null}
              <span className="chip">{tr("localOnly")}</span>
            </div>
            <p className="text-sm text-muted">
              {tr(CATS.find((cat) => cat.id === item.category)?.key ?? "categoryMail")}
              {item.note ? ` · ${item.note}` : ""}
            </p>
            <p className="mt-2 text-sm">
              {tr("status")}: {item.read ? tr("on") : tr("off")} / {item.edit ? tr("on") : tr("off")} / {item.control ? tr("on") : tr("off")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setScopes({ read: item.read, edit: item.edit, control: item.control });
                  setAsk({ permit: item.id });
                }}
              >
                {tr("changePermit")}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setAsk({ id: item.id })}>
                {tr("remove")}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Consent
        open={ask === "add"}
        title={tr("permissionTitle")}
        body={tr("permissionBody")}
        confirmLabel={tr("acceptPermit")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() =>
          void act.run(async () => {
            await addConnector({
              data: { ...form, permit: { ...scopes, accepted: true } satisfies Permit },
            });
            setForm({ platform: "", category: "mail", note: "" });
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
            await setConnectorPermit({ data: { id, permit: { ...scopes, accepted: true } } });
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
        body={tr("removePlatform")}
        confirmLabel={tr("remove")}
        pending={act.pending}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          if (!ask || typeof ask !== "object" || !("id" in ask)) return;
          const id = ask.id;
          void act.run(async () => {
            await deleteConnector({ data: { id, accepted: true } });
            setAsk(null);
          });
        }}
      />
    </div>
  );
}
