import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { ConnectorTypeName } from "@/lib/app-data/types";
import { DAY_DEFAULT_CENTS, PER_DEFAULT_CENTS, DAY_CEILING_CENTS, PER_CEILING_CENTS, CAP_MIN_CENTS } from "./limits";

export type LiveMail = {
  id: string;
  from: string;
  subject: string;
  preview: string;
  when: string;
  url: string;
};

export type LiveAccount = {
  id: string;
  name: string;
  mask: string;
  balance: string;
  currency: string;
  kind: "bank" | "portfolio";
};

export type LivePayload<T> = {
  ok: boolean;
  items: T[];
  error: string;
  loginRequired: boolean;
  loginUrl: string;
};

const MOVABLE = new Set(["USD", "USDC", "USDT"]);

function cleanError(message: string): string {
  return message.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "").slice(0, 280);
}

function decode(value: string): string {
  return value
    .replace(/&#0*39;/g, "'")
    .replace(/"/g, '"')
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function httpsUrl(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("https://")) return "";
  try {
    const url = new URL(value);
    if (url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

async function gate(tool: string, args: Record<string, unknown>, connectorType: string) {
  const { callTool } = await import("@/lib/app-data/client.server");
  return callTool(tool, args, { connectorType: connectorType as ConnectorTypeName });
}

function pack<T>(result: { ok: boolean; data: unknown; errorMessage?: string; loginRequired?: boolean; loginUrl?: string; pending?: boolean }, items: T[]): LivePayload<T> {
  return {
    ok: result.ok,
    items: result.ok ? items : [],
    error: result.ok ? "" : cleanError(result.errorMessage || (result.pending ? "liveGrant" : "liveNotMoved")),
    loginRequired: !!result.loginRequired,
    loginUrl: httpsUrl(result.loginUrl),
  };
}

function readMail(data: unknown): LiveMail[] {
  const root = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const threads = Array.isArray(root.threads) ? root.threads : [];
  const items: LiveMail[] = [];
  for (const thread of threads) {
    if (!thread || typeof thread !== "object") continue;
    const row = thread as Record<string, unknown>;
    const messages = Array.isArray(row.messages) ? row.messages : [];
    const message = (messages[0] && typeof messages[0] === "object" ? messages[0] : row) as Record<string, unknown>;
    items.push({
      id: String(message.message_id || row.thread_id || items.length),
      from: String(message.from || "").slice(0, 160),
      subject: String(message.subject || "(no subject)").slice(0, 180),
      preview: decode(String(message.body_preview || row.snippet || "")).slice(0, 500),
      when: String(message.date || "").slice(0, 80),
      url: httpsUrl(row.url),
    });
  }
  return items.slice(0, 20);
}

function readPortfolios(data: unknown): LiveAccount[] {
  const root = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const portfolios = Array.isArray(root.portfolios) ? root.portfolios : [];
  return portfolios.slice(0, 20).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const id = String(row.uuid || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return [];
    return [
      {
        id,
        name: `Portfolio ${index + 1}`,
        mask: "",
        balance: "",
        currency: "USD",
        kind: "portfolio" as const,
      },
    ];
  });
}

export const liveMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async () => {
    const result = await gate("gmail_search", { query: "in:inbox newer_than:30d", max_results: 15 }, "Gmail");
    return pack(result, readMail(result.data));
  });

const OPENS = {
  gmail: { connector: "Gmail", tools: ["gmail_search"], args: { query: "in:inbox newer_than:14d", max_results: 5 } },
  outlook: { connector: "Outlook", tools: ["outlook_search"], args: { query: "inbox" } },
  teams: { connector: "MicrosoftTeams", tools: ["teams_search_messages"], args: { query: "" } },
  calendar: { connector: "GoogleCalendar", tools: ["google_calendar_list_calendars"], args: {} },
  coinbase: { connector: "Coinbase", tools: ["coinbase___coinbase_portfolios_list"], args: {} },
  paypal: { connector: "Paypal", tools: ["paypal___paypal_get_userinfo", "paypal_get_userinfo"], args: {} },
  xmoney: { connector: "X Money", tools: ["x_money___get_balance", "xmoney_get_balance"], args: {} },
} as const;

function missingTool(message: string): boolean {
  return /not found|unknown tool|no such tool|unrecognized/i.test(message);
}

export const liveOpen = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { source: keyof typeof OPENS }) => {
    if (!OPENS[input.source]) throw new Error("fieldRequired");
    return input;
  })
  .handler(async ({ data }) => {
    const spec = OPENS[data.source];
    let result = await gate(spec.tools[0], spec.args, spec.connector);
    for (const tool of spec.tools.slice(1)) {
      if (result.ok || result.loginRequired) break;
      if (!missingTool(result.errorMessage || "")) break;
      result = await gate(tool, spec.args, spec.connector);
    }
    return {
      ok: result.ok,
      count: 0,
      error: result.ok ? "" : cleanError(result.errorMessage || (result.pending ? "liveGrant" : "signInUnavailable")),
      loginRequired: !!result.loginRequired,
      loginUrl: httpsUrl(result.loginUrl),
    };
  });

export const livePortfolios = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async () => {
    const result = await gate("coinbase___coinbase_portfolios_list", {}, "Coinbase");
    return pack(result, readPortfolios(result.data));
  });

export type WalletLine = { id: string; label: string; amount: string; currency: string };

function plainAmount(value: unknown): string {
  const raw = typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value.trim() : "";
  return /^-?\d+(\.\d+)?$/.test(raw) ? raw : "";
}

function findBox(node: unknown, key: string, depth = 0): Record<string, unknown> | null {
  if (!node || typeof node !== "object" || depth > 5) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findBox(item, key, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const row = node as Record<string, unknown>;
  const hit = row[key];
  if (hit && typeof hit === "object" && !Array.isArray(hit)) return hit as Record<string, unknown>;
  for (const value of Object.values(row)) {
    const found = findBox(value, key, depth + 1);
    if (found) return found;
  }
  return null;
}

function readWalletAmount(data: unknown): { amount: string; currency: string } | null {
  const box = findBox(data, "total_cash_equivalent_balance") ?? findBox(data, "total_balance");
  if (!box) return null;
  const amount = plainAmount(box.value ?? box.amount);
  const currency = String(box.currency || "USD").replace(/[^A-Za-z]/g, "").slice(0, 8) || "USD";
  return amount ? { amount, currency } : null;
}

export const liveWallet = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async () => {
    const listed = await gate("coinbase___coinbase_portfolios_list", {}, "Coinbase");
    if (!listed.ok) return pack(listed, [] as WalletLine[]);
    const ids = readPortfolios(listed.data).map((item) => item.id).slice(0, 3);
    const lines: WalletLine[] = [];
    for (const [index, id] of ids.entries()) {
      const detail = await gate("coinbase___coinbase_portfolios_get", { portfolio_id: id, currency: "USD" }, "Coinbase");
      if (!detail.ok) {
        if (detail.loginRequired) return pack(detail, [] as WalletLine[]);
        continue;
      }
      const holding = readWalletAmount(detail.data);
      if (!holding) continue;
      lines.push({ id: `wallet-${index + 1}`, label: `Wallet ${index + 1}`, amount: holding.amount, currency: holding.currency });
    }
    return pack(listed, lines);
  });

function storedCap(value: unknown, fallback: number, ceiling: number): number {
  const n = Math.round(Number(value));
  if (!Number.isInteger(n) || n < CAP_MIN_CENTS || n > ceiling) return fallback;
  return n;
}

export const liveMove = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: { fromId: string; toId: string; amount: string; currency: string; accepted: boolean }) => input,
  )
  .handler(async ({ context, data }) => {
    if (!data.accepted) return { ok: false, moved: false, error: "mustConsent", loginRequired: false, loginUrl: "" };
    const fromId = String(data.fromId || "");
    const toId = String(data.toId || "");
    const currency = String(data.currency || "").toUpperCase();
    if (!/^[0-9a-f-]{36}$/i.test(fromId) || !/^[0-9a-f-]{36}$/i.test(toId) || fromId === toId) {
      return { ok: false, moved: false, error: "fieldRequired", loginRequired: false, loginUrl: "" };
    }
    if (!MOVABLE.has(currency)) return { ok: false, moved: false, error: "capRange", loginRequired: false, loginUrl: "" };
    const amount = String(data.amount || "").trim();
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) return { ok: false, moved: false, error: "positive", loginRequired: false, loginUrl: "" };
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isInteger(cents) || cents <= 0) return { ok: false, moved: false, error: "positive", loginRequired: false, loginUrl: "" };

    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const caps = await sql<{ per_cap_cents: number; day_cap_cents: number }>`
      select per_cap_cents, day_cap_cents from js_profile where user_id = ${context.userId}
    `;
    const per = storedCap(caps[0]?.per_cap_cents, PER_DEFAULT_CENTS, PER_CEILING_CENTS);
    const day = storedCap(caps[0]?.day_cap_cents, DAY_DEFAULT_CENTS, DAY_CEILING_CENTS);
    if (cents > per) return { ok: false, moved: false, error: "overCap", loginRequired: false, loginUrl: "" };
    const spent = await sql<{ cents: number }>`
      select coalesce(sum(amount_cents), 0)::int as cents
      from js_txn
      where user_id = ${context.userId} and created_at >= date_trunc('day', now())
    `;
    if (Number(spent[0]?.cents || 0) + cents > day) {
      return { ok: false, moved: false, error: "overDay", loginRequired: false, loginUrl: "" };
    }

    const result = await gate(
      "coinbase___coinbase_transfer",
      { amount, currency, from: fromId, to: toId },
      "Coinbase",
    );
    if (!result.ok) {
      return {
        ok: false,
        moved: false,
        error: cleanError(result.errorMessage || "liveNotMoved"),
        loginRequired: !!result.loginRequired,
        loginUrl: httpsUrl(result.loginUrl),
      };
    }
    await sql`
      insert into js_txn (id, user_id, from_id, to_id, from_name, to_name, amount_cents, currency, memo)
      values (
        ${crypto.randomUUID()}, ${context.userId}, ${"coinbase"}, ${"coinbase"},
        ${"Coinbase"}, ${"Coinbase"}, ${cents}, ${currency}, ${"provider-move"}
      )
    `;
    return { ok: true, moved: true, error: "", loginRequired: false, loginUrl: "" };
  });
