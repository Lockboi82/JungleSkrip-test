import { useState, type FormEvent } from "react";
import { redirectToLoginIfRequired } from "@/lib/app-data/login";
import { liveMove, liveOpen, livePortfolios, liveWallet, type LiveAccount, type WalletLine } from "@/lib/desk/live";
import { formatMoney } from "@/lib/desk/format";
import { explain, useDesk, useLang, useT } from "@/lib/desk/store";
import type { Key } from "@/lib/i18n";
import { Field, Note } from "./bits";

const MAIL_SIGN_INS = [
  { id: "gmail", key: "openGmail" },
  { id: "outlook", key: "openOutlook" },
  { id: "teams", key: "openTeams" },
  { id: "calendar", key: "openCalendar" },
] as const;

function SignInGroup({ title, hint, sources }: { title: "signIns"; hint: "signInHint"; sources: readonly (typeof MAIL_SIGN_INS)[number][] }) {
  const tr = useT();
  const lang = useLang();
  const [pending, setPending] = useState("");
  const [note, setNote] = useState("");

  async function open(source: (typeof MAIL_SIGN_INS)[number]["id"]) {
    setPending(source);
    setNote("");
    try {
      const result = await liveOpen({ data: { source } });
      openLogin(result);
      const known = result.error === "liveGrant" || result.error === "signInUnavailable" || result.error === "fieldRequired";
      setNote(result.loginRequired ? tr("liveGrant") : result.ok ? tr("signInReady") : known ? tr(result.error as "liveGrant") : result.error || tr("signInUnavailable"));
    } catch (err) {
      setNote(explain(err, lang));
    } finally {
      setPending("");
    }
  }

  return (
    <section className="card grid gap-3">
      <div>
        <h2 className="display text-2xl">{tr(title)}</h2>
        <p className="mt-1 text-muted">{tr(hint)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {sources.map((source) => (
          <button key={source.id} type="button" className="btn btn-primary" disabled={pending !== ""} onClick={() => void open(source.id)}>
            {pending === source.id ? tr("working") : tr(source.key)}
          </button>
        ))}
      </div>
      <Note>{note}</Note>
    </section>
  );
}

type BrowserWallet = { id: string; label: string; amount: string };

function ethereumProvider(): { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } | null {
  if (typeof window === "undefined") return null;
  const eth = (window as unknown as { ethereum?: { request?: unknown } }).ethereum;
  if (!eth || typeof eth.request !== "function") return null;
  return eth as { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
}

function solanaProvider(): { connect: () => Promise<{ publicKey?: { toString?: () => string } }> } | null {
  if (typeof window === "undefined") return null;
  const sol = (window as unknown as { solana?: { connect?: unknown } }).solana;
  if (!sol || typeof sol.connect !== "function") return null;
  return sol as { connect: () => Promise<{ publicKey?: { toString?: () => string } }> };
}

function shortAddress(value: string): string {
  return value.length > 12 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value;
}

export function WalletDesk() {
  const tr = useT();
  const lang = useLang();
  const [rows, setRows] = useState<WalletLine[]>([]);
  const [browser, setBrowser] = useState<BrowserWallet[]>([]);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    setPending(true);
    setNote("");
    try {
      const payload = await liveWallet();
      openLogin(payload);
      setRows(payload.items);
      setNote(payload.ok ? (payload.items.length ? "" : tr("walletEmpty")) : payload.error || tr("liveGrant"));
    } catch (err) {
      setNote(explain(err, lang));
    } finally {
      setPending(false);
    }
  }

  async function connectEth() {
    const eth = ethereumProvider();
    if (!eth) {
      setNote(tr("walletNone"));
      return;
    }
    setPending(true);
    setNote("");
    try {
      const accounts = await eth.request({ method: "eth_requestAccounts" });
      const address = Array.isArray(accounts) ? String(accounts[0] || "") : "";
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) throw new Error("rejected");
      const hex = await eth.request({ method: "eth_getBalance", params: [address, "latest"] });
      const wei = typeof hex === "string" && /^0x[0-9a-fA-F]+$/.test(hex) ? BigInt(hex) : 0n;
      const whole = wei / 1000000000000000000n;
      const frac = (wei % 1000000000000000000n).toString().padStart(18, "0").slice(0, 6);
      setBrowser((current) => [
        { id: "eth", label: shortAddress(address), amount: `${whole.toString()}.${frac} ETH` },
        ...current.filter((item) => item.id !== "eth"),
      ]);
    } catch {
      setNote(tr("walletRejected"));
    } finally {
      setPending(false);
    }
  }

  async function connectSol() {
    const sol = solanaProvider();
    if (!sol) {
      setNote(tr("walletNone"));
      return;
    }
    setPending(true);
    setNote("");
    try {
      const result = await sol.connect();
      const address = result.publicKey?.toString?.() || "";
      if (!address) throw new Error("rejected");
      setBrowser((current) => [
        { id: "sol", label: shortAddress(address), amount: tr("walletInApp") },
        ...current.filter((item) => item.id !== "sol"),
      ]);
    } catch {
      setNote(tr("walletRejected"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card grid gap-3">
      <div>
        <h2 className="display text-2xl">{tr("walletTitle")}</h2>
        <p className="mt-1 text-muted">{tr("walletLead")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => void load()} disabled={pending}>
          {pending ? tr("working") : tr("walletShow")}
        </button>
        <button type="button" className="btn" onClick={() => void connectEth()} disabled={pending}>
          {tr("walletConnectEth")}
        </button>
        <button type="button" className="btn" onClick={() => void connectSol()} disabled={pending}>
          {tr("walletConnectSol")}
        </button>
      </div>
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id} className="flex items-baseline justify-between gap-3">
            <span>{row.label}</span>
            <span className="text-2xl tabular-nums">
              {row.amount} {row.currency}
            </span>
          </li>
        ))}
        {browser.map((row) => (
          <li key={row.id} className="flex items-baseline justify-between gap-3">
            <span>{row.label}</span>
            <span className="text-2xl tabular-nums">{row.amount}</span>
          </li>
        ))}
      </ul>
      {note ? <p>{note}</p> : null}
    </section>
  );
}

export function SignInBar() {
  return <SignInGroup title="signIns" hint="signInHint" sources={MAIL_SIGN_INS} />;
}

const PAY_SOURCES = [
  { id: "coinbase", key: "openCoinbase" },
  { id: "paypal", key: "openPaypal" },
  { id: "xmoney", key: "openXMoney" },
] as const;

export function PaySignIn() {
  const tr = useT();
  const lang = useLang();
  const [pending, setPending] = useState("");
  const [note, setNote] = useState("");

  async function open(source: (typeof PAY_SOURCES)[number]["id"]) {
    setPending(source);
    setNote("");
    try {
      const result = await liveOpen({ data: { source } });
      openLogin(result);
      const known = result.error === "liveGrant" || result.error === "signInUnavailable" || result.error === "fieldRequired";
      setNote(
        result.loginRequired ? tr("liveGrant") : result.ok ? tr("payConnected") : known ? tr(result.error as "liveGrant") : result.error || tr("signInUnavailable"),
      );
    } catch (err) {
      setNote(explain(err, lang));
    } finally {
      setPending("");
    }
  }

  return (
    <section className="card grid gap-3">
      <div>
        <h2 className="display text-2xl">{tr("paySignTitle")}</h2>
        <p className="mt-1 text-muted">{tr("paySignHint")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PAY_SOURCES.map((source) => (
          <button key={source.id} type="button" className="btn btn-primary" disabled={pending !== ""} onClick={() => void open(source.id)}>
            {pending === source.id ? tr("working") : tr(source.key)}
          </button>
        ))}
      </div>
      <Note>{note}</Note>
    </section>
  );
}

function openLogin(payload: { loginRequired: boolean; loginUrl: string }) {
  if (!payload.loginRequired || !payload.loginUrl) return;
  redirectToLoginIfRequired({ ok: false, data: null, loginRequired: true, loginUrl: payload.loginUrl });
}

export function LiveMailList() {
  const tr = useT();
  const lang = useLang();
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    setPending(true);
    setStatus("");
    try {
      const payload = await liveOpen({ data: { source: "gmail" } });
      openLogin(payload);
      setStatus(payload.loginRequired ? tr("liveGrant") : payload.ok ? tr("signInReady") : payload.error || tr("liveGrant"));
    } catch (err) {
      setStatus(explain(err, lang));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-2xl">{tr("liveOpenMail")}</h2>
          <p className="mt-1 text-muted">{tr("liveMailHint")}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void load()} disabled={pending}>
          {pending ? tr("working") : tr("liveOpenMail")}
        </button>
      </div>
      {status ? <p className="text-lg">{status}</p> : null}
      <p className="text-muted">{tr("noPersonal")}</p>
    </section>
  );
}

export function LiveMoney() {
  const tr = useT();
  const lang = useLang();
  const profile = useDesk((s) => s.bundle?.profile);
  const [portfolios, setPortfolios] = useState<LiveAccount[]>([]);
  const [note, setNote] = useState("");
  const [moved, setMoved] = useState(false);
  const [pending, setPending] = useState(false);
  const [move, setMove] = useState({ fromId: "", toId: "", amount: "", currency: "USD", accepted: false });

  function say(error: string) {
    const known: Key[] = ["mustConsent", "fieldRequired", "capRange", "positive", "overCap", "overDay", "liveGrant", "liveNotMoved", "noSecret"];
    setMoved(false);
    setNote(known.includes(error as Key) ? tr(error as Key) : error || tr("liveNotMoved"));
  }

  async function load() {
    setPending(true);
    try {
      const bookPayload = await livePortfolios();
      openLogin(bookPayload);
      setPortfolios(bookPayload.items);
      if (!bookPayload.ok) say(bookPayload.error);
    } catch (err) {
      setMoved(false);
      setNote(explain(err, lang));
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!move.accepted) {
      say("mustConsent");
      return;
    }
    setPending(true);
    setMoved(false);
    setNote(tr("liveWorking"));
    try {
      const result = await liveMove({ data: move });
      openLogin(result);
      if (result.moved) {
        setMoved(true);
        setNote(tr("liveMoved"));
        setMove({ ...move, amount: "", accepted: false });
      } else {
        say(result.error);
      }
    } catch (err) {
      setMoved(false);
      setNote(explain(err, lang));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <section className="card grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="display text-2xl">{tr("liveMoveTitle")}</h2>
            <p className="mt-1 text-muted">{tr("liveMoveHint")}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => void load()} disabled={pending}>
            {pending ? tr("working") : tr("openCoinbase")}
          </button>
        </div>
        <p className="text-lg">
          {tr("capApplies")}: {profile ? formatMoney(profile.perCapCents, "USD", lang) : ""}
        </p>
        {portfolios.length < 2 ? <p className="text-lg">{tr("liveNeedTwo")}</p> : null}
        <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr("from")}>
              <select className="field" required value={move.fromId} onChange={(e) => setMove({ ...move, fromId: e.target.value })}>
                <option value="">{tr("from")}</option>
                {portfolios.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr("to")}>
              <select className="field" required value={move.toId} onChange={(e) => setMove({ ...move, toId: e.target.value })}>
                <option value="">{tr("to")}</option>
                {portfolios.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr("amount")}>
              <input className="field text-lg tabular-nums" inputMode="decimal" required value={move.amount} onChange={(e) => setMove({ ...move, amount: e.target.value })} />
            </Field>
            <Field label={tr("currency")}>
              <select className="field" value={move.currency} onChange={(e) => setMove({ ...move, currency: e.target.value })}>
                {["USD", "USDC", "USDT"].map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </Field>
          </div>
          <label className="flex min-h-11 items-start gap-3 text-lg">
            <input
              type="checkbox"
              className="mt-1 size-5"
              checked={move.accepted}
              onChange={(e) => setMove({ ...move, accepted: e.target.checked })}
            />
            <span>{tr("liveConfirm")}</span>
          </label>
          <button className="btn btn-primary" type="submit" disabled={pending || portfolios.length < 2}>
            {pending ? tr("liveWorking") : tr("confirmMove")}
          </button>
        </form>
        {moved ? <p className="text-lg">{note}</p> : <Note>{note}</Note>}
      </section>
    </div>
  );
}
