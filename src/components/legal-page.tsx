import { useEffect, useState } from "react";
import { updateProfile } from "@/lib/desk/api";
import { DAY_CEILING_CENTS, PER_CEILING_CENTS } from "@/lib/desk/limits";
import { formatMoney } from "@/lib/desk/format";
import { useDesk, useLang, useT } from "@/lib/desk/store";
import { Field, Logo, Note, PageHead, Wordmark, useAct } from "./bits";

export function LegalPage() {
  const bundle = useDesk((s) => s.bundle);
  const tr = useT();
  const lang = useLang();
  const act = useAct();
  const profile = bundle?.profile;
  const [per, setPer] = useState("");
  const [day, setDay] = useState("");

  useEffect(() => {
    if (!profile) return;
    setPer((profile.perCapCents / 100).toFixed(2));
    setDay((profile.dayCapCents / 100).toFixed(2));
  }, [profile?.perCapCents, profile?.dayCapCents]);

  if (!profile) return null;

  function cents(raw: string): number {
    if (!/^\d+(\.\d{1,2})?$/.test(raw.trim())) return Number.NaN;
    return Math.round(Number(raw) * 100);
  }

  return (
    <div className="grid gap-4">
      <PageHead title={tr("legalTitle")} lead={tr("notABank")} />
      <article className="card grid gap-4">
        <div className="flex items-center gap-3">
          <Logo size={48} />
          <Wordmark />
        </div>
        <p className="text-lg leading-relaxed">{tr("legalP1")}</p>
        <p className="text-lg leading-relaxed">{tr("legalP2")}</p>
        <p>{tr("legalP3")}</p>
        <p>{tr("legalP4")}</p>
        <p>{tr("legalP5")}</p>
        <p className="text-sm text-muted">{tr("copyright")}</p>
      </article>
      <form
        className="card grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const perCapCents = cents(per);
          const dayCapCents = cents(day);
          if (!Number.isFinite(perCapCents) || !Number.isFinite(dayCapCents)) {
            act.setError(tr("capRange"));
            return;
          }
          void act.run(() => updateProfile({ data: { perCapCents, dayCapCents } }));
        }}
      >
        <h2 className="display text-2xl">{tr("capTitle")}</h2>
        <p className="text-muted">{tr("capHint")}</p>
        <p className="text-sm text-muted">
          {tr("capPer")} {formatMoney(PER_CEILING_CENTS, "USD", lang)} · {tr("capDay")} {formatMoney(DAY_CEILING_CENTS, "USD", lang)}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("capPer")}>
            <input className="field text-lg tabular-nums" inputMode="decimal" value={per} onChange={(e) => setPer(e.target.value)} />
          </Field>
          <Field label={tr("capDay")}>
            <input className="field text-lg tabular-nums" inputMode="decimal" value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
        </div>
        <Note>{act.error}</Note>
        <button className="btn btn-primary" type="submit" disabled={act.pending}>
          {tr("capSave")}
        </button>
      </form>
    </div>
  );
}
