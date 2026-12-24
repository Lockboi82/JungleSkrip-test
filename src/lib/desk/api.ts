import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, withTransaction } from "@/lib/db";
import { t } from "@/lib/i18n";
import { isLang } from "@/lib/i18n";
import {
  CAP_MIN_CENTS,
  DAY_CEILING_CENTS,
  DAY_DEFAULT_CENTS,
  looksSecret,
  PER_CEILING_CENTS,
  PER_DEFAULT_CENTS,
  type TextScale,
} from "./limits";
import type {
  Account,
  AccountKind,
  Agent,
  Bundle,
  Category,
  ChatMessage,
  Connector,
  DeskError,
  Mail,
  Permit,
  Profile,
  Subscription,
  ThemeId,
  Thread,
  Txn,
} from "./types";

const THEMES = ["army", "space", "matrix"] as const;
const KINDS = ["personal", "business", "card"] as const;
const CATS = ["mail", "bank", "chat", "sub"] as const;
const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "MXN", "BRL", "INR"] as const;
const MAX_CENTS = 100_000_000;

const lastAi = new Map<string, number>();

function bad(message: string): never {
  throw new Error(message);
}

function flag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function parseCents(raw: string, allowZero: boolean): number {
  const trimmed = raw.trim();
  if (!trimmed) return allowZero ? 0 : bad("positive");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) bad("positive");
  const cents = Math.round(Number(trimmed) * 100);
  if (!Number.isInteger(cents) || cents < 0 || cents > MAX_CENTS) bad("positive");
  if (cents === 0 && !allowZero) bad("positive");
  return cents;
}

function asTheme(value: string): ThemeId {
  return THEMES.includes(value as ThemeId) ? (value as ThemeId) : "army";
}

function asKind(value: string): AccountKind {
  if (!KINDS.includes(value as AccountKind)) bad("fieldRequired");
  return value as AccountKind;
}

function asCat(value: string): Category {
  if (!CATS.includes(value as Category)) bad("fieldRequired");
  return value as Category;
}

function asCurrency(value: string): string {
  const code = value.trim().toUpperCase();
  if (!CURRENCIES.includes(code as (typeof CURRENCIES)[number])) bad("fieldRequired");
  return code;
}

function permitOf(input: Permit): Permit {
  if (!input?.accepted) bad("mustConsent");
  const read = !!input.read;
  const edit = !!input.edit;
  const control = !!input.control;
  if (!read && !edit && !control) bad("mustConsent");
  return { read, edit, control, accepted: true };
}

function last4of(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!/^\d{4}$/.test(trimmed)) bad("badLast4");
  return trimmed;
}

function ruleFor(message: string): "ruleAuth" | "ruleNet" | "rulePermit" | "ruleGeneric" {
  const m = message.toLowerCase();
  if (m.includes("unauthorized") || m.includes("401")) return "ruleAuth";
  if (m.includes("fetch") || m.includes("network") || m.includes("offline")) return "ruleNet";
  if (m.includes("permission") || m.includes("control") || m.includes("consent")) return "rulePermit";
  return "ruleGeneric";
}

async function db() {
  return getSql();
}

async function ensure(userId: string) {
  const sql = await db();
  await sql`insert into js_profile (user_id) values (${userId}) on conflict (user_id) do nothing`;
  const profiles = await sql<{ seeded: boolean }>`
    select seeded from js_profile where user_id = ${userId}
  `;
  const seeded = flag(profiles[0]?.seeded);
  await sql`
    insert into js_agent (id, user_id, name, instructions, builtin, active)
    select ${`${userId}::skrip`}, ${userId}, ${"Skrip"},
      ${"You are Skrip, the built-in repair agent for JungleSkrip. Explain the failure in plain language and give one next step inside this desk. You do not operate banks, inboxes, or other companies' apps. You do not move real money."},
      true, true
    where not exists (
      select 1 from js_agent where user_id = ${userId} and builtin = true
    )
  `;
  await sql`
    insert into js_connector (id, user_id, platform, category, note, read_ok, edit_ok, control_ok, sample)
    values
      (${`${userId}::desk-mail`}, ${userId}, ${"Desk mailbox"}, ${"mail"}, ${"Copies you type. No inbox sign-in."}, true, true, false, false),
      (${`${userId}::desk-chat`}, ${userId}, ${"Desk messages"}, ${"chat"}, ${"Kept on this desk. No chat-app sign-in."}, true, true, true, false)
    on conflict (id) do nothing
  `;
  if (seeded) return;

  const mailId = `${userId}::mail`;
  const chatId = `${userId}::chat`;
  const bankId = `${userId}::bank`;
  const subId = `${userId}::sub`;
  const bizId = `${userId}::biz`;
  const perId = `${userId}::per`;
  const threadId = `${userId}::thread`;

  await sql`
    insert into js_connector (id, user_id, platform, category, note, read_ok, edit_ok, control_ok, sample)
    values
      (${mailId}, ${userId}, ${"Sample mail file"}, ${"mail"}, ${"Local copies only"}, true, true, false, true),
      (${chatId}, ${userId}, ${"Sample city chat"}, ${"chat"}, ${"Not delivered off this desk"}, true, true, true, true),
      (${bankId}, ${userId}, ${"Sample ledger"}, ${"bank"}, ${"Nicknames, not a bank login"}, true, true, true, true),
      (${subId}, ${userId}, ${"Sample renewals"}, ${"sub"}, ${"Tracking only"}, true, true, false, true)
    on conflict (id) do nothing
  `;
  await sql`
    insert into js_account (
      id, user_id, name, kind, institution, last4, currency, balance_cents,
      read_ok, edit_ok, control_ok, sample
    ) values
      (${bizId}, ${userId}, ${"Northwind operating"}, ${"business"}, ${"Sample bank nickname"}, ${"4242"}, ${"USD"}, 240000, true, true, true, true),
      (${perId}, ${userId}, ${"Personal cash"}, ${"personal"}, ${"Sample credit union"}, ${"1881"}, ${"USD"}, 86000, true, true, true, true)
    on conflict (id) do nothing
  `;
  await sql`
    insert into js_mail (id, user_id, connector_id, sender, subject, body, sample)
    values (
      ${`${userId}::note`}, ${userId}, ${mailId}, ${"records@northwind.example"},
      ${"Welcome to the desk"},
      ${"This sample was not downloaded from an inbox. Replace it with notes you choose to keep."},
      true
    )
    on conflict (id) do nothing
  `;
  await sql`
    insert into js_thread (id, user_id, connector_id, channel, peer, sample)
    values (${threadId}, ${userId}, ${chatId}, ${"Front desk"}, ${"City permits"}, true)
    on conflict (id) do nothing
  `;
  await sql`
    insert into js_message (id, user_id, thread_id, body, mine)
    values (
      ${`${userId}::msg`}, ${userId}, ${threadId},
      ${"This thread lives only on your JungleSkrip desk."},
      false
    )
    on conflict (id) do nothing
  `;
  await sql`
    insert into js_sub (id, user_id, connector_id, name, amount_cents, currency, cadence, next_on, sample)
    values (
      ${`${userId}::domain`}, ${userId}, ${subId}, ${"Sample domain name"}, 1800, ${"USD"}, ${"yearly"}, ${"2026-06-01"}, true
    )
    on conflict (id) do nothing
  `;
  await sql`update js_profile set seeded = true where user_id = ${userId}`;
}

function asScale(value: string): TextScale {
  return value === "lg" || value === "xl" ? value : "md";
}

function storedCap(value: unknown, fallback: number, ceiling: number): number {
  const n = Math.round(num(value));
  if (n < CAP_MIN_CENTS || n > ceiling) return fallback;
  return n;
}

function mustCap(value: number, ceiling: number): number {
  const n = Math.round(value);
  if (!Number.isInteger(n) || n < CAP_MIN_CENTS || n > ceiling) bad("capRange");
  return n;
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    language: isLang(text(row.language)) ? text(row.language) : "en",
    theme: asTheme(text(row.theme)),
    walkthroughDone: flag(row.walkthrough_done),
    updateChecks: flag(row.update_checks),
    bugShare: flag(row.bug_share),
    agreementsOk: flag(row.agreements_ok),
    perCapCents: storedCap(row.per_cap_cents, PER_DEFAULT_CENTS, PER_CEILING_CENTS),
    dayCapCents: storedCap(row.day_cap_cents, DAY_DEFAULT_CENTS, DAY_CEILING_CENTS),
    textScale: asScale(text(row.text_scale)),
    highContrast: flag(row.high_contrast),
    reduceMotion: flag(row.reduce_motion),
  };
}

async function readBundle(userId: string): Promise<Bundle> {
  await ensure(userId);
  const sql = await db();
  const profiles = await sql<Record<string, unknown>>`
    select language, theme, walkthrough_done, update_checks, bug_share, agreements_ok,
      per_cap_cents, day_cap_cents, text_scale, high_contrast, reduce_motion
    from js_profile where user_id = ${userId}
  `;
  const accountRows = await sql<Record<string, unknown>>`
    select id, name, kind, institution, last4, currency, balance_cents, read_ok, edit_ok, control_ok, sample
    from js_account where user_id = ${userId} order by created_at asc
  `;
  const connectorRows = await sql<Record<string, unknown>>`
    select id, platform, category, note, read_ok, edit_ok, control_ok, sample
    from js_connector where user_id = ${userId} order by created_at asc
  `;
  const mailRows = await sql<Record<string, unknown>>`
    select id, connector_id, sender, subject, body, sample, created_at::text as created_at
    from js_mail where user_id = ${userId} order by created_at desc limit 100
  `;
  const threadRows = await sql<Record<string, unknown>>`
    select id, connector_id, channel, peer, sample
    from js_thread where user_id = ${userId} order by created_at desc limit 80
  `;
  const messageRows = await sql<Record<string, unknown>>`
    select id, thread_id, body, mine, created_at::text as created_at
    from js_message where user_id = ${userId} order by created_at asc limit 300
  `;
  const subRows = await sql<Record<string, unknown>>`
    select id, connector_id, name, amount_cents, currency, cadence, next_on, sample
    from js_sub where user_id = ${userId} order by next_on asc limit 80
  `;
  const txnRows = await sql<Record<string, unknown>>`
    select id, from_id, to_id, from_name, to_name, amount_cents, currency, memo, created_at::text as created_at
    from js_txn where user_id = ${userId} order by created_at desc limit 50
  `;
  const agentRows = await sql<Record<string, unknown>>`
    select id, name, instructions, builtin, active
    from js_agent where user_id = ${userId} order by builtin desc, created_at asc
  `;
  const errorRows = await sql<Record<string, unknown>>`
    select id, message, context, diagnosis, shared, created_at::text as created_at
    from js_error where user_id = ${userId} order by created_at desc limit 40
  `;
  const spentRows = await sql<Record<string, unknown>>`
    select currency, sum(amount_cents)::int as cents
    from js_txn
    where user_id = ${userId} and created_at >= date_trunc('day', now())
    group by currency
  `;

  const connectors: Connector[] = connectorRows.map((row) => ({
    id: text(row.id),
    platform: text(row.platform),
    category: asCat(text(row.category)),
    note: text(row.note),
    read: flag(row.read_ok),
    edit: flag(row.edit_ok),
    control: flag(row.control_ok),
    sample: flag(row.sample),
  }));
  const byConnector = new Map(connectors.map((item) => [item.id, item]));

  const accounts: Account[] = accountRows.map((row) => {
    const read = flag(row.read_ok);
    return {
      id: text(row.id),
      name: text(row.name),
      kind: KINDS.includes(text(row.kind) as AccountKind) ? (text(row.kind) as AccountKind) : "personal",
      institution: read ? text(row.institution) : "",
      last4: read ? text(row.last4) : "",
      currency: text(row.currency),
      balanceCents: read ? num(row.balance_cents) : null,
      read,
      edit: flag(row.edit_ok),
      control: flag(row.control_ok),
      sample: flag(row.sample),
    };
  });

  const mail: Mail[] = mailRows.map((row) => {
    const connector = byConnector.get(text(row.connector_id));
    const redacted = !connector?.read;
    return {
      id: text(row.id),
      connectorId: text(row.connector_id),
      sender: redacted ? "" : text(row.sender),
      subject: redacted ? "" : text(row.subject),
      body: redacted ? "" : text(row.body),
      sample: flag(row.sample),
      createdAt: text(row.created_at),
      redacted,
    };
  });

  const threads: Thread[] = threadRows.map((row) => ({
    id: text(row.id),
    connectorId: text(row.connector_id),
    channel: text(row.channel),
    peer: text(row.peer),
    sample: flag(row.sample),
  }));

  const messages: ChatMessage[] = messageRows.map((row) => ({
    id: text(row.id),
    threadId: text(row.thread_id),
    body: text(row.body),
    mine: flag(row.mine),
    createdAt: text(row.created_at),
  }));

  const subs: Subscription[] = subRows.map((row) => ({
    id: text(row.id),
    connectorId: text(row.connector_id),
    name: text(row.name),
    amountCents: num(row.amount_cents),
    currency: text(row.currency),
    cadence: text(row.cadence) === "yearly" ? "yearly" : "monthly",
    nextOn: text(row.next_on),
    sample: flag(row.sample),
  }));

  const txns: Txn[] = txnRows.map((row) => ({
    id: text(row.id),
    fromId: text(row.from_id),
    toId: text(row.to_id),
    fromName: text(row.from_name),
    toName: text(row.to_name),
    amountCents: num(row.amount_cents),
    currency: text(row.currency),
    memo: text(row.memo),
    createdAt: text(row.created_at),
  }));

  const agents: Agent[] = agentRows.map((row) => ({
    id: text(row.id),
    name: text(row.name),
    instructions: text(row.instructions),
    builtin: flag(row.builtin),
    active: flag(row.active),
  }));

  const errors: DeskError[] = errorRows.map((row) => ({
    id: text(row.id),
    message: text(row.message),
    context: text(row.context),
    diagnosis: text(row.diagnosis),
    shared: flag(row.shared),
    createdAt: text(row.created_at),
  }));

  return {
    profile: mapProfile(profiles[0] ?? {}),
    accounts,
    connectors,
    mail,
    threads,
    messages,
    subs,
    txns,
    spentToday: spentRows.map((row) => ({ currency: text(row.currency), cents: num(row.cents) })),
    agents,
    errors,
  };
}

async function connectorFor(userId: string, id: string, category?: Category) {
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select id, category, read_ok, edit_ok, control_ok
    from js_connector where id = ${id} and user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) bad("fieldRequired");
  if (category && text(row.category) !== category) bad("fieldRequired");
  return {
    id: text(row.id),
    edit: flag(row.edit_ok),
    control: flag(row.control_ok),
    read: flag(row.read_ok),
  };
}

export const loadDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => readBundle(context.userId));

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: Partial<Profile>) => input ?? {})
  .handler(async ({ context, data }) => {
    const sql = await db();
    await ensure(context.userId);
    const current = await sql<Record<string, unknown>>`
      select language, theme, walkthrough_done, update_checks, bug_share, agreements_ok,
        per_cap_cents, day_cap_cents, text_scale, high_contrast, reduce_motion
      from js_profile where user_id = ${context.userId}
    `;
    const prev = mapProfile(current[0] ?? {});
    const perCapCents = data.perCapCents == null ? prev.perCapCents : mustCap(data.perCapCents, PER_CEILING_CENTS);
    const dayCapCents = data.dayCapCents == null ? prev.dayCapCents : mustCap(data.dayCapCents, DAY_CEILING_CENTS);
    if (perCapCents > dayCapCents) bad("capRange");
    const next: Profile = {
      language: data.language && isLang(data.language) ? data.language : prev.language,
      theme: data.theme ? asTheme(data.theme) : prev.theme,
      walkthroughDone: typeof data.walkthroughDone === "boolean" ? data.walkthroughDone : prev.walkthroughDone,
      updateChecks: typeof data.updateChecks === "boolean" ? data.updateChecks : prev.updateChecks,
      bugShare: typeof data.bugShare === "boolean" ? data.bugShare : prev.bugShare,
      agreementsOk: typeof data.agreementsOk === "boolean" ? data.agreementsOk : prev.agreementsOk,
      perCapCents,
      dayCapCents,
      textScale: data.textScale === "md" || data.textScale === "lg" || data.textScale === "xl" ? data.textScale : prev.textScale,
      highContrast: typeof data.highContrast === "boolean" ? data.highContrast : prev.highContrast,
      reduceMotion: typeof data.reduceMotion === "boolean" ? data.reduceMotion : prev.reduceMotion,
    };
    await sql`
      update js_profile set
        language = ${next.language},
        theme = ${next.theme},
        walkthrough_done = ${next.walkthroughDone},
        update_checks = ${next.updateChecks},
        bug_share = ${next.bugShare},
        agreements_ok = ${next.agreementsOk},
        per_cap_cents = ${next.perCapCents},
        day_cap_cents = ${next.dayCapCents},
        text_scale = ${next.textScale},
        high_contrast = ${next.highContrast},
        reduce_motion = ${next.reduceMotion}
      where user_id = ${context.userId}
    `;
    return next;
  });

export const addConnector = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { platform: string; category: string; note: string; permit: Permit }) => input)
  .handler(async ({ context, data }) => {
    const permit = permitOf(data.permit);
    const platform = clip(data.platform ?? "", 48);
    const note = clip(data.note ?? "", 160);
    if (!platform) bad("fieldRequired");
    if (looksSecret(`${platform}\n${note}`)) bad("noSecret");
    const category = asCat(data.category);
    const sql = await db();
    await sql`
      insert into js_connector (id, user_id, platform, category, note, read_ok, edit_ok, control_ok, sample)
      values (${crypto.randomUUID()}, ${context.userId}, ${platform}, ${category}, ${note}, ${permit.read}, ${permit.edit}, ${permit.control}, false)
    `;
  });

export const setConnectorPermit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; permit: Permit }) => input)
  .handler(async ({ context, data }) => {
    const permit = permitOf(data.permit);
    const sql = await db();
    const rows = await sql`
      update js_connector set read_ok = ${permit.read}, edit_ok = ${permit.edit}, control_ok = ${permit.control}
      where id = ${data.id} and user_id = ${context.userId}
      returning id
    `;
    if (!rows.length) bad("fieldRequired");
  });

export const deleteConnector = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; accepted: boolean }) => input)
  .handler(async ({ context, data }) => {
    if (!data.accepted) bad("mustConsent");
    const connector = await connectorFor(context.userId, data.id);
    if (!connector.edit) bad("needEdit");
    const sql = await db();
    await sql`
      delete from js_message where user_id = ${context.userId} and thread_id in (
        select id from js_thread where user_id = ${context.userId} and connector_id = ${data.id}
      )
    `;
    await sql`delete from js_thread where user_id = ${context.userId} and connector_id = ${data.id}`;
    await sql`delete from js_mail where user_id = ${context.userId} and connector_id = ${data.id}`;
    await sql`delete from js_sub where user_id = ${context.userId} and connector_id = ${data.id}`;
    await sql`delete from js_connector where user_id = ${context.userId} and id = ${data.id}`;
  });

export const addAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      name: string;
      kind: string;
      institution: string;
      last4: string;
      currency: string;
      opening: string;
      permit: Permit;
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const permit = permitOf(data.permit);
    const name = clip(data.name ?? "", 60);
    if (!name) bad("fieldRequired");
    const kind = asKind(data.kind);
    const institution = clip(data.institution ?? "", 60);
    const last4 = last4of(data.last4 ?? "");
    const currency = asCurrency(data.currency || "USD");
    const opening = parseCents(data.opening || "0", true);
    const sql = await db();
    await sql`
      insert into js_account (
        id, user_id, name, kind, institution, last4, currency, balance_cents, read_ok, edit_ok, control_ok, sample
      ) values (
        ${crypto.randomUUID()}, ${context.userId}, ${name}, ${kind}, ${institution}, ${last4}, ${currency},
        ${opening}, ${permit.read}, ${permit.edit}, ${permit.control}, false
      )
    `;
  });

export const setAccountPermit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; permit: Permit }) => input)
  .handler(async ({ context, data }) => {
    const permit = permitOf(data.permit);
    const sql = await db();
    const rows = await sql`
      update js_account set read_ok = ${permit.read}, edit_ok = ${permit.edit}, control_ok = ${permit.control}
      where id = ${data.id} and user_id = ${context.userId}
      returning id
    `;
    if (!rows.length) bad("fieldRequired");
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; accepted: boolean; drop: boolean }) => input)
  .handler(async ({ context, data }) => {
    if (!data.accepted) bad("mustConsent");
    await withTransaction(async (sql) => {
      const rows = await sql<Record<string, unknown>>`
        select id, name, currency, balance_cents, edit_ok, control_ok
        from js_account
        where id = ${data.id} and user_id = ${context.userId}
        for update
      `;
      const row = rows[0];
      if (!row) bad("fieldRequired");
      if (!flag(row.edit_ok)) bad("needEdit");
      const balance = num(row.balance_cents);
      if (balance > 0 && !flag(row.control_ok)) bad("needControl");
      if (balance > 0 && !data.drop) bad("balanceDrop");
      if (balance > 0 && data.drop) {
        await sql`
          insert into js_txn (id, user_id, from_id, to_id, from_name, to_name, amount_cents, currency, memo)
          values (
            ${crypto.randomUUID()}, ${context.userId}, ${data.id}, ${"dropped"},
            ${text(row.name)}, ${"Dropped"}, ${balance}, ${text(row.currency)},
            ${"Funds dropped on account removal"}
          )
        `;
      }
      await sql`delete from js_account where id = ${data.id} and user_id = ${context.userId}`;
    });
  });

export const transfer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: { fromId: string; toId: string; amount: string; memo: string; accepted: boolean }) => input,
  )
  .handler(async ({ context, data }) => {
    if (!data.accepted) bad("mustConsent");
    if (!data.fromId || !data.toId) bad("fieldRequired");
    if (data.fromId === data.toId) bad("sameAccount");
    const amount = parseCents(data.amount ?? "", false);
    const memo = clip(data.memo ?? "", 140);
    await withTransaction(async (sql) => {
      // Lock both rows in a consistent order to avoid deadlocks
      const ids = [data.fromId, data.toId].sort();
      const rows = await sql<Record<string, unknown>>`
        select id, name, currency, balance_cents, control_ok
        from js_account
        where user_id = ${context.userId} and id in (${ids[0]}, ${ids[1]})
        for update
      `;
      const from = rows.find((row) => text(row.id) === data.fromId);
      const to = rows.find((row) => text(row.id) === data.toId);
      if (!from || !to) bad("fieldRequired");
      if (!flag(from.control_ok) || !flag(to.control_ok)) bad("needControl");
      if (text(from.currency) !== text(to.currency)) bad("currencyMismatch");
      const caps = await sql<Record<string, unknown>>`
        select per_cap_cents, day_cap_cents from js_profile where user_id = ${context.userId}
      `;
      const per = storedCap(caps[0]?.per_cap_cents, PER_DEFAULT_CENTS, PER_CEILING_CENTS);
      const day = storedCap(caps[0]?.day_cap_cents, DAY_DEFAULT_CENTS, DAY_CEILING_CENTS);
      if (amount > per) bad("overCap");
      const spent = await sql<Record<string, unknown>>`
        select coalesce(sum(amount_cents), 0)::int as cents
        from js_txn
        where user_id = ${context.userId}
          and currency = ${text(from.currency)}
          and created_at >= date_trunc('day', now())
      `;
      if (num(spent[0]?.cents) + amount > day) bad("overDay");
      if (num(from.balance_cents) < amount) bad("insufficient");
      await sql`
        update js_account set balance_cents = balance_cents - ${amount}
        where id = ${data.fromId} and user_id = ${context.userId}
      `;
      await sql`
        update js_account set balance_cents = balance_cents + ${amount}
        where id = ${data.toId} and user_id = ${context.userId}
      `;
      await sql`
        insert into js_txn (id, user_id, from_id, to_id, from_name, to_name, amount_cents, currency, memo)
        values (
          ${crypto.randomUUID()}, ${context.userId}, ${data.fromId}, ${data.toId},
          ${text(from.name)}, ${text(to.name)}, ${amount}, ${text(from.currency)}, ${memo}
        )
      `;
    });
  });

export const addMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { connectorId: string; sender: string; subject: string; body: string }) => input)
  .handler(async ({ context, data }) => {
    const connector = await connectorFor(context.userId, data.connectorId, "mail");
    if (!connector.edit) bad("needEdit");
    const sender = clip(data.sender ?? "", 80);
    const subject = clip(data.subject ?? "", 120);
    const body = clip(data.body ?? "", 4000);
    if (!sender || !subject || !body) bad("fieldRequired");
    const sql = await db();
    await sql`
      insert into js_mail (id, user_id, connector_id, sender, subject, body, sample)
      values (${crypto.randomUUID()}, ${context.userId}, ${data.connectorId}, ${sender}, ${subject}, ${body}, false)
    `;
  });

export const deleteMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await db();
    const rows = await sql<Record<string, unknown>>`
      select connector_id from js_mail where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0]) bad("fieldRequired");
    const connector = await connectorFor(context.userId, text(rows[0].connector_id));
    if (!connector.edit) bad("needEdit");
    await sql`delete from js_mail where id = ${data.id} and user_id = ${context.userId}`;
  });

export const addThread = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { connectorId: string; channel: string; peer: string }) => input)
  .handler(async ({ context, data }) => {
    const connector = await connectorFor(context.userId, data.connectorId, "chat");
    if (!connector.edit) bad("needEdit");
    const channel = clip(data.channel ?? "", 60);
    const peer = clip(data.peer ?? "", 60);
    if (!channel || !peer) bad("fieldRequired");
    const sql = await db();
    await sql`
      insert into js_thread (id, user_id, connector_id, channel, peer, sample)
      values (${crypto.randomUUID()}, ${context.userId}, ${data.connectorId}, ${channel}, ${peer}, false)
    `;
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { threadId: string; body: string }) => input)
  .handler(async ({ context, data }) => {
    const body = clip(data.body ?? "", 2000);
    if (!body) bad("fieldRequired");
    const sql = await db();
    const threads = await sql<Record<string, unknown>>`
      select connector_id from js_thread where id = ${data.threadId} and user_id = ${context.userId}
    `;
    if (!threads[0]) bad("fieldRequired");
    const connector = await connectorFor(context.userId, text(threads[0].connector_id), "chat");
    if (!connector.control) bad("needControl");
    await sql`
      insert into js_message (id, user_id, thread_id, body, mine)
      values (${crypto.randomUUID()}, ${context.userId}, ${data.threadId}, ${body}, true)
    `;
  });

export const addSub = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      connectorId: string;
      name: string;
      amount: string;
      currency: string;
      cadence: string;
      nextOn: string;
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const connector = await connectorFor(context.userId, data.connectorId, "sub");
    if (!connector.edit) bad("needEdit");
    const name = clip(data.name ?? "", 80);
    if (!name) bad("fieldRequired");
    const amount = parseCents(data.amount ?? "", false);
    const currency = asCurrency(data.currency || "USD");
    const cadence = data.cadence === "yearly" ? "yearly" : "monthly";
    const nextOn = /^\d{4}-\d{2}-\d{2}$/.test(data.nextOn ?? "") ? data.nextOn : bad("fieldRequired");
    const sql = await db();
    await sql`
      insert into js_sub (id, user_id, connector_id, name, amount_cents, currency, cadence, next_on, sample)
      values (${crypto.randomUUID()}, ${context.userId}, ${data.connectorId}, ${name}, ${amount}, ${currency}, ${cadence}, ${nextOn}, false)
    `;
  });

export const deleteSub = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await db();
    const rows = await sql<Record<string, unknown>>`
      select connector_id from js_sub where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0]) bad("fieldRequired");
    const connector = await connectorFor(context.userId, text(rows[0].connector_id));
    if (!connector.edit) bad("needEdit");
    await sql`delete from js_sub where id = ${data.id} and user_id = ${context.userId}`;
  });

export const addAgent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name: string; instructions: string }) => input)
  .handler(async ({ context, data }) => {
    const name = clip(data.name ?? "", 40);
    const instructions = clip(data.instructions ?? "", 2000);
    if (!name || !instructions) bad("fieldRequired");
    const sql = await db();
    await sql`
      insert into js_agent (id, user_id, name, instructions, builtin, active)
      values (${crypto.randomUUID()}, ${context.userId}, ${name}, ${instructions}, false, false)
    `;
  });

export const activateAgent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await db();
    const rows = await sql`
      select id from js_agent where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows.length) bad("fieldRequired");
    await sql`update js_agent set active = false where user_id = ${context.userId}`;
    await sql`update js_agent set active = true where id = ${data.id} and user_id = ${context.userId}`;
  });

export const deleteAgent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await db();
    const rows = await sql<Record<string, unknown>>`
      select builtin, active from js_agent where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!rows[0] || flag(rows[0].builtin)) bad("fieldRequired");
    await sql`delete from js_agent where id = ${data.id} and user_id = ${context.userId} and builtin = false`;
    if (flag(rows[0].active)) {
      await sql`
        update js_agent set active = true
        where user_id = ${context.userId} and builtin = true
      `;
    }
  });

export const reportClientError = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { message: string; context: string }) => input)
  .handler(async ({ context, data }) => {
    const message = clip(data.message ?? "", 400);
    const where = clip(data.context ?? "", 80);
    if (!message) return { id: "" };
    const sql = await db();
    await ensure(context.userId);
    const dup = await sql<{ id: string }>`
      select id from js_error
      where user_id = ${context.userId} and message = ${message}
      order by created_at desc limit 1
    `;
    if (dup[0]) return { id: dup[0].id };
    const profile = await sql<Record<string, unknown>>`
      select language, bug_share from js_profile where user_id = ${context.userId}
    `;
    const lang = isLang(text(profile[0]?.language)) ? text(profile[0]?.language) : "en";
    const diagnosis = t(lang, ruleFor(message));
    const id = crypto.randomUUID();
    await sql`
      insert into js_error (id, user_id, message, context, diagnosis, shared)
      values (${id}, ${context.userId}, ${message}, ${where}, ${diagnosis}, ${flag(profile[0]?.bug_share)})
    `;
    return { id };
  });

export const diagnoseError = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const now = Date.now();
    const prev = lastAi.get(context.userId) ?? 0;
    if (now - prev < 15000) bad("working");
    const sql = await db();
    const errors = await sql<Record<string, unknown>>`
      select message, context from js_error where id = ${data.id} and user_id = ${context.userId}
    `;
    const row = errors[0];
    if (!row) bad("fieldRequired");
    const agents = await sql<Record<string, unknown>>`
      select name, instructions from js_agent
      where user_id = ${context.userId} and active = true
      limit 1
    `;
    const profile = await sql<Record<string, unknown>>`
      select language from js_profile where user_id = ${context.userId}
    `;
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) bad("aiUnavailable");
    lastAi.set(context.userId, now);
    const lang = text(profile[0]?.language) || "en";
    const agentName = text(agents[0]?.name) || "Skrip";
    const instructions = clip(text(agents[0]?.instructions), 1500);
    const system = [
      `You are ${agentName}, a repair agent inside JungleSkrip, a self-hosted command desk.`,
      instructions,
      "Rules you cannot override:",
      "Never ask for passwords, full card numbers, CVV, PIN, or bank logins.",
      "Never suggest skipping a transfer confirmation.",
      "JungleSkrip cannot sign into Gmail, banks, WhatsApp, iMessage, SMS, or Slack.",
      "Money moves only inside the user's own ledger after they confirm.",
      `Reply in language code ${lang}. At most 90 words. Say what failed and one next step.`,
    ].join("\n");
    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        max_tokens: 280,
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `Error: ${clip(text(row.message), 400)}\nContext: ${clip(text(row.context), 80)}`,
          },
        ],
      }),
    });
    if (!res.ok) bad("aiFailed");
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const diagnosis = clip(body.choices?.[0]?.message?.content ?? "", 1200);
    if (!diagnosis) bad("aiFailed");
    await sql`
      update js_error set diagnosis = ${diagnosis}
      where id = ${data.id} and user_id = ${context.userId}
    `;
    return { diagnosis };
  });
