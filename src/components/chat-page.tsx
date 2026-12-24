import { useEffect, useState } from "react";
import { addThread, sendMessage } from "@/lib/desk/api";
import { formatWhen } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { Field, Note, PageHead, useAct } from "./bits";

export function ChatPage() {
  const bundle = useDesk((s) => s.bundle);
  const refresh = useDesk((s) => s.refresh);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const [threadId, setThreadId] = useState("");
  const [draft, setDraft] = useState("");
  const [form, setForm] = useState({ connectorId: "", channel: "", peer: "" });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => void refresh(), 8000);
    return () => window.clearInterval(id);
  }, [refresh]);

  if (!bundle) return null;
  const connectors = bundle.connectors.filter((item) => item.category === "chat");
  const selected = bundle.threads.find((item) => item.id === threadId) ?? bundle.threads[0];
  const connector = connectors.find((item) => item.id === selected?.connectorId);
  const messages = bundle.messages.filter((item) => item.threadId === selected?.id);
  const hidden = connector ? !connector.read : false;

  return (
    <div className="grid gap-4">
      <PageHead title={tr("chatTitle")} lead={tr("chatLead")} />
      <div className="flex flex-wrap gap-2">
        {bundle.threads.map((thread) => (
          <button
            key={thread.id}
            type="button"
            className={selected?.id === thread.id ? "btn btn-primary" : "btn"}
            onClick={() => setThreadId(thread.id)}
          >
            {thread.peer}
          </button>
        ))}
        <button type="button" className="btn" onClick={() => setOpen((v) => !v)}>
          {tr("newThread")}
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
                await addThread({ data: form });
                setOpen(false);
                setForm({ connectorId: "", channel: "", peer: "" });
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
            <Field label={tr("channel")}>
              <input className="field" required value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} />
            </Field>
            <Field label={tr("peer")}>
              <input className="field" required value={form.peer} onChange={(e) => setForm({ ...form, peer: e.target.value })} />
            </Field>
            <button className="btn btn-primary" type="submit" disabled={act.pending}>
              {tr("add")}
            </button>
          </form>
        )
      ) : null}
      {!selected ? <p className="text-muted">{tr("emptyChat")}</p> : null}
      {selected ? (
        <section className="card grid gap-3">
          <div>
            <h2 className="display text-2xl">{selected.channel}</h2>
            <p className="text-sm text-muted">
              {selected.peer} · {tr("keptLocal")}
            </p>
          </div>
          <div className="grid max-h-96 gap-2 overflow-y-auto">
            {hidden ? <p>{tr("hidden")}</p> : null}
            {!hidden
              ? messages.map((message) => (
                  <article
                    key={message.id}
                    className={message.mine ? "ms-8 rounded-card bg-surface-2 p-3" : "me-8 rounded-card border border-line p-3"}
                  >
                    <p className="text-xs text-muted">
                      {message.mine ? tr("you") : selected.peer} · {formatWhen(message.createdAt, lang)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-lg leading-relaxed">{message.body}</p>
                  </article>
                ))
              : null}
          </div>
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const body = draft;
              void act.run(async () => {
                await sendMessage({ data: { threadId: selected.id, body } });
                setDraft("");
              });
            }}
          >
            <label className="label" htmlFor="live-message">
              {tr("message")}
            </label>
            <textarea
              id="live-message"
              className="field"
              value={draft}
              disabled={!connector?.control}
              onChange={(e) => setDraft(e.target.value)}
            />
            <p className="text-sm text-muted">{tr("queuedNote")}</p>
            {!connector?.control ? <p className="text-sm text-warn">{tr("needControl")}</p> : null}
            <button className="btn btn-primary" type="submit" disabled={act.pending || !connector?.control || !draft.trim()}>
              {tr("send")}
            </button>
          </form>
        </section>
      ) : null}
      <Note>{act.error}</Note>
    </div>
  );
}
