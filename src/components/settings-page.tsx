import { useEffect, useState } from "react";
import { updateProfile } from "@/lib/desk/api";
import { useDesk, useT } from "@/lib/desk/store";
import { LANGS } from "@/lib/i18n";
import { APP_VERSION } from "@/lib/version";
import { Consent, Note, PageHead, useAct } from "./bits";
import { InstallApp } from "./install-app";

export function SettingsPage() {
  const bundle = useDesk((s) => s.bundle);
  const refresh = useDesk((s) => s.refresh);
  const tr = useT();
  const act = useAct();
  const [online, setOnline] = useState(true);
  const [status, setStatus] = useState("");
  const [askNet, setAskNet] = useState(false);
  const [askBug, setAskBug] = useState(false);
  const [askAgree, setAskAgree] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (!bundle) return null;
  const profile = bundle.profile;

  async function checkUpdates() {
    if (!online) {
      setStatus(tr("updatesOffline"));
      return;
    }
    if (!profile.updateChecks) {
      setAskNet(true);
      return;
    }
    try {
      const res = await fetch("/version.json", { cache: "no-store" });
      if (!res.ok) throw new Error("checkFailed");
      const body = (await res.json()) as { version?: string };
      setStatus(body.version === APP_VERSION ? tr("updatesCurrent") : tr("updatesBehind"));
    } catch {
      setStatus(tr("checkFailed"));
    }
  }

  function exportBugs() {
    if (!profile.bugShare) {
      setAskBug(true);
      return;
    }
    if (bundle && bundle.errors.length === 0) {
      setStatus(tr("exportEmpty"));
      return;
    }
    const payload = (bundle?.errors ?? []).map((item) => ({
      message: item.message,
      context: item.context,
      diagnosis: item.diagnosis,
      at: item.createdAt,
      version: APP_VERSION,
    }));
    const blob = new Blob([JSON.stringify({ app: "JungleSkrip", notes: payload }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jungleskrip-bugs.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-4">
      <PageHead title={tr("settingsTitle")} lead={tr("settingsLead")} />
      <section className="card grid gap-3">
        <h2 className="display text-2xl">{tr("langLabel")}</h2>
        <p className="text-sm text-muted">{tr("languagesNote")}</p>
        <label className="label" htmlFor="lang">
          {tr("langLabel")}
        </label>
        <select
          id="lang"
          className="field"
          value={profile.language}
          onChange={(event) => void act.run(() => updateProfile({ data: { language: event.target.value } }))}
        >
          {LANGS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </section>
      <section className="card grid gap-3">
        <h2 className="display text-2xl">{tr("a11yTitle")}</h2>
        <p className="text-sm text-muted">{tr("textSize")}</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["md", "textMd"],
              ["lg", "textLg"],
              ["xl", "textXl"],
            ] as const
          ).map(([id, key]) => (
            <button
              key={id}
              type="button"
              className={profile.textScale === id ? "btn btn-primary" : "btn"}
              onClick={() => void act.run(() => updateProfile({ data: { textScale: id } }))}
            >
              {tr(key)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={profile.highContrast ? "btn btn-primary" : "btn"}
          onClick={() => void act.run(() => updateProfile({ data: { highContrast: !profile.highContrast } }))}
        >
          {tr("contrastOn")}
        </button>
        <button
          type="button"
          className={profile.reduceMotion ? "btn btn-primary" : "btn"}
          onClick={() => void act.run(() => updateProfile({ data: { reduceMotion: !profile.reduceMotion } }))}
        >
          {tr("motionOn")}
        </button>
      </section>
      <section className="card grid gap-3">
        <h2 className="display text-2xl">{tr("appearance")}</h2>
        <p className="text-sm text-muted">{tr("themeLabel")}</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["army", "themeArmy"],
              ["space", "themeSpace"],
              ["matrix", "themeMatrix"],
            ] as const
          ).map(([id, key]) => (
            <button
              key={id}
              type="button"
              className={profile.theme === id ? "btn btn-primary" : "btn"}
              onClick={() => void act.run(() => updateProfile({ data: { theme: id } }))}
            >
              {tr(key)}
            </button>
          ))}
        </div>
      </section>
      <section className="card grid gap-3">
        <h2 className="display text-2xl">{tr("netLabel")}</h2>
        <p>
          {tr("status")}: {online ? tr("online") : tr("offline")}
        </p>
        <p className="text-sm text-muted">{tr("wifiNote")}</p>
        <p className="text-sm text-muted">{tr("updatesBody")}</p>
        <p>
          {tr("updatesLabel")}: {profile.updateChecks ? tr("on") : tr("off")}
        </p>
        <div className="flex flex-wrap gap-2">
          {!profile.updateChecks ? (
            <button type="button" className="btn" onClick={() => setAskNet(true)}>
              {tr("allowNet")}
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => void act.run(() => updateProfile({ data: { updateChecks: false } }))}>
              {tr("off")}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => void checkUpdates()}>
            {tr("checkUpdates")}
          </button>
        </div>
      </section>
      <section className="card grid gap-3">
        <h2 className="display text-2xl">{tr("agreementsLabel")}</h2>
        <p className="text-sm">{tr("agree")}</p>
        <p>
          {profile.agreementsOk ? tr("on") : tr("off")}
        </p>
        {!profile.agreementsOk ? (
          <button type="button" className="btn btn-primary w-fit" onClick={() => setAskAgree(true)}>
            {tr("confirm")}
          </button>
        ) : null}
        <p className="text-sm text-muted">{tr("bugBody")}</p>
        <p>
          {tr("bugLabel")}: {profile.bugShare ? tr("on") : tr("off")}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => (profile.bugShare ? void act.run(() => updateProfile({ data: { bugShare: false } })) : setAskBug(true))}>
            {profile.bugShare ? tr("off") : tr("bugLabel")}
          </button>
          <button type="button" className="btn" onClick={exportBugs}>
            {tr("exportBugs")}
          </button>
          <button type="button" className="btn" onClick={() => void act.run(() => updateProfile({ data: { walkthroughDone: false } }))}>
            {tr("replayTour")}
          </button>
        </div>
      </section>
      <InstallApp tr={tr} />
      <section className="card grid gap-2 text-sm text-muted">
        <p>{tr("githubNote")}</p>
        <p>
          {tr("version")} {APP_VERSION}
        </p>
        <p>{tr("copyright")}</p>
      </section>
      {status ? <p className="text-sm">{status}</p> : null}
      <Note>{act.error}</Note>
      <Consent
        open={askNet}
        title={tr("updatesLabel")}
        body={tr("updatesNeedNet")}
        confirmLabel={tr("allowNet")}
        pending={act.pending}
        onCancel={() => setAskNet(false)}
        onConfirm={() =>
          void act.run(async () => {
            await updateProfile({ data: { updateChecks: true } });
            setAskNet(false);
          })
        }
      />
      <Consent
        open={askBug}
        title={tr("bugLabel")}
        body={tr("bugBody")}
        confirmLabel={tr("confirm")}
        pending={act.pending}
        onCancel={() => setAskBug(false)}
        onConfirm={() =>
          void act.run(async () => {
            await updateProfile({ data: { bugShare: true } });
            setAskBug(false);
          })
        }
      />
      <Consent
        open={askAgree}
        title={tr("agreementsLabel")}
        body={tr("agree")}
        confirmLabel={tr("confirm")}
        pending={act.pending}
        onCancel={() => setAskAgree(false)}
        onConfirm={() =>
          void act.run(async () => {
            await updateProfile({ data: { agreementsOk: true } });
            setAskAgree(false);
          })
        }
      />
    </div>
  );
}
