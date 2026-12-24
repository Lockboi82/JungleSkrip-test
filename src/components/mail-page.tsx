import { useState } from "react";
import { addMail, deleteMail } from "@/lib/desk/api";
import { formatWhen } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { Field, Note, PageHead, useAct } from "./bits";
import { LiveMailList } from "./live";

export function MailPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ connectorId: "", sender: "", subject: "", body: "" });
  if (!bundle) return null;
  const connectors = bundle.connectors.filter((item) => item.category === "mail");
  const query = q.trim().toLowerCase();
  const rows = bundle.mail.filter((item) => {
    if (!query || item.redacted) return !query || item.redacted;
    return `${item.subject} ${item.sender} ${item.body}`.toLowerCase().includes(query);
  });
  return (
    <div className="grid gap-4">
      <PageHead title={tr("mailTitle")} lead={tr("mailLead")} />
      <LiveMailList />
      <div className="flex flex-wrap gap-2">
        <input className="field max-w-xs" value={q} placeholder={tr("search")} onChange={(e) => setQ(e.target.value)} aria-label={tr("search")} />
        <button type="button" className="btn btn-primary" onClick={() => setOpen((v) => !v)}>
          {tr("newMail")}
        </button>
      </div>
      {open ? (
        connectors.length === 0 ? (
          <p className="card text-muted">{tr("connectFirst")}</p>
        ) : (
          <form
            className="card grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void act.run(async () => {
                await addMail({ data: form });
                setForm({ connectorId: connectors[0]?.id ?? "", sender: "", subject: "", body: "" });
                setOpen(false);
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
            <Field label={tr("sender")}>
              <input className="field" required value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} />
            </Field>
            <Field label={tr("subject")}>
              <input className="field" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </Field>
            <Field label={tr("body")}>
              <textarea className="field" required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
            <Note>{act.error}</Note>
            <button className="btn btn-primary" type="submit" disabled={act.pending}>
              {act.pending ? tr("working") : tr("save")}
            </button>
          </form>
        )
      ) : null}
      {rows.length === 0 ? <p className="text-muted">{tr("emptyMail")}</p> : null}
      <ul className="grid gap-3">
        {rows.map((item) => (
          <li key={item.id} className="card">
            {item.redacted ? (
              <p>{tr("hidden")}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="display text-2xl">{item.subject}</h2>
                  {item.sample ? <span className="chip">{tr("sample")}</span> : null}
                </div>
                <p className="text-sm text-muted">
                  {item.sender} · {formatWhen(item.createdAt, lang)}
                </p>
                <p className="mt-2 whitespace-pre-wrap">{item.body}</p>
              </>
            )}
            <button
              type="button"
              className="btn btn-danger mt-3"
              onClick={() => void act.run(() => deleteMail({ data: { id: item.id } }))}
            >
              {tr("delete")}
            </button>
          </li>
        ))}
      </ul>
      <Note>{!open ? act.error : null}</Note>
    </div>
  );
}
