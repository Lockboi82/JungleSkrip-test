import { useState } from "react";
import { activateAgent, addAgent, deleteAgent, diagnoseError, reportClientError } from "@/lib/desk/api";
import { formatWhen } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { Field, Note, PageHead, useAct } from "./bits";

export function AgentsPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const [form, setForm] = useState({ name: "", instructions: "" });
  if (!bundle) return null;

  return (
    <div className="grid gap-4">
      <PageHead title={tr("agentsTitle")} lead={tr("agentsLead")} />
      <ul className="grid gap-3">
        {bundle.agents.map((agent) => (
          <li key={agent.id} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="display text-2xl">{agent.name}</h2>
              {agent.builtin ? <span className="chip">{tr("builtin")}</span> : null}
              {agent.active ? <span className="chip">{tr("active")}</span> : null}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{agent.instructions}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {!agent.active ? (
                <button type="button" className="btn btn-primary" onClick={() => void act.run(() => activateAgent({ data: { id: agent.id } }))}>
                  {tr("useAgent")}
                </button>
              ) : null}
              {!agent.builtin ? (
                <button type="button" className="btn btn-danger" onClick={() => void act.run(() => deleteAgent({ data: { id: agent.id } }))}>
                  {tr("delete")}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <form
        className="card grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void act.run(async () => {
            await addAgent({ data: form });
            setForm({ name: "", instructions: "" });
          });
        }}
      >
        <h2 className="display text-2xl">{tr("addAgent")}</h2>
        <p className="text-sm text-muted">{tr("customHint")}</p>
        <Field label={tr("agentName")}>
          <input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={tr("agentInstructions")}>
          <textarea className="field" required value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
        </Field>
        <button className="btn btn-primary" type="submit" disabled={act.pending}>
          {tr("addAgent")}
        </button>
      </form>
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="display text-2xl">{tr("errorLog")}</h2>
          <button
            type="button"
            className="btn"
            onClick={() =>
              void act.run(() =>
                reportClientError({
                  data: { message: "Sample: the desk refreshed with nothing to fix.", context: "sample" },
                }),
              )
            }
          >
            {tr("askSkrip")}
          </button>
        </div>
        {bundle.errors.length === 0 ? <p className="text-muted">{tr("emptyErrors")}</p> : null}
        {bundle.errors.map((item) => (
          <article key={item.id} className="card">
            <p className="text-sm text-muted">{formatWhen(item.createdAt, lang)}</p>
            <p className="mt-1">{item.message}</p>
            <p className="mt-2 text-sm text-muted">{tr("diagnosis")}</p>
            <p>{item.diagnosis}</p>
            <button
              type="button"
              className="btn btn-primary mt-3"
              disabled={act.pending}
              onClick={() => void act.run(() => diagnoseError({ data: { id: item.id } }))}
            >
              {act.pending ? tr("diagnosing") : tr("diagnose")}
            </button>
          </article>
        ))}
      </section>
      <Note>{act.error}</Note>
    </div>
  );
}
