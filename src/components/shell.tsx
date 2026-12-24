import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Bot,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  Repeat,
  Scale,
  Settings,
  Unlink,
  X,
} from "lucide-react";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { reportClientError, updateProfile } from "@/lib/desk/api";
import { useDesk, useT } from "@/lib/desk/store";
import { dirFor, type Key } from "@/lib/i18n";
import { Logo, Wordmark } from "./bits";

const NAV: { to: "/" | "/mail" | "/money" | "/chat" | "/subs" | "/links" | "/agents" | "/settings" | "/legal"; key: Key; icon: typeof Mail }[] = [
  { to: "/", key: "navDesk", icon: LayoutDashboard },
  { to: "/mail", key: "navMail", icon: Mail },
  { to: "/money", key: "navMoney", icon: ArrowLeftRight },
  { to: "/chat", key: "navChat", icon: MessageSquare },
  { to: "/subs", key: "navSubs", icon: Repeat },
  { to: "/links", key: "navLinks", icon: Unlink },
  { to: "/agents", key: "navAgents", icon: Bot },
  { to: "/settings", key: "navSettings", icon: Settings },
  { to: "/legal", key: "navLegal", icon: Scale },
];

const TOUR: { title: Key; body: Key }[] = [
  { title: "walk1t", body: "walk1b" },
  { title: "walk2t", body: "walk2b" },
  { title: "walk3t", body: "walk3b" },
  { title: "walk4t", body: "walk4b" },
  { title: "walk5t", body: "walk5b" },
  { title: "walk6t", body: "walk6b" },
];

function applyChrome(profile: { theme: string; language: string; textScale: string; highContrast: boolean; reduceMotion: boolean }) {
  const root = document.documentElement;
  root.dataset.theme = profile.theme;
  root.lang = profile.language;
  root.dir = dirFor(profile.language);
  root.dataset.text = profile.textScale || "md";
  root.dataset.contrast = profile.highContrast ? "high" : "off";
  root.dataset.motion = profile.reduceMotion ? "reduce" : "full";
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const bundle = useDesk((s) => s.bundle);
  const loading = useDesk((s) => s.loading);
  const error = useDesk((s) => s.error);
  const toast = useDesk((s) => s.toast);
  const refresh = useDesk((s) => s.refresh);
  const setToast = useDesk((s) => s.setToast);
  const tr = useT();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (user?.id) void refresh();
  }, [user?.id, refresh]);

  useEffect(() => {
    if (!bundle) return;
    applyChrome(bundle.profile);
  }, [bundle]);

  useEffect(() => {
    if (!user?.id) return;
    const seen = new Set<string>();
    const onError = (event: ErrorEvent) => {
      const message = (event.message || "").slice(0, 400);
      if (!message || seen.has(message)) return;
      seen.add(message);
      void reportClientError({ data: { message, context: "window" } })
        .then(() => refresh())
        .then(() => setToast("reportSaved"))
        .catch(() => undefined);
    };
    window.addEventListener("error", onError);
    return () => window.removeEventListener("error", onError);
  }, [user?.id, refresh, setToast]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast, setToast]);

  if (isPending || (!bundle && loading)) {
    return (
      <main className="grid min-h-screen place-items-center gap-3 px-6">
        <Logo size={48} />
        <Wordmark />
        <p className="text-muted">{tr("loading")}</p>
      </main>
    );
  }
  if (!user || error === "Unauthorized") return <RedirectToSignIn />;
  if (!bundle) {
    return (
      <main className="grid min-h-screen place-items-center gap-3 px-6 text-center">
        <Logo size={48} />
        <p className="max-w-md text-muted">{error || tr("retry")}</p>
        <button type="button" className="btn btn-primary" onClick={() => void refresh()}>
          {tr("retry")}
        </button>
      </main>
    );
  }

  const sample =
    bundle.accounts.some((item) => item.sample) ||
    bundle.mail.some((item) => item.sample) ||
    bundle.connectors.some((item) => item.sample) ||
    bundle.subs.some((item) => item.sample) ||
    bundle.threads.some((item) => item.sample);
  const showTour = !bundle.profile.walkthroughDone;
  const primary = NAV.slice(0, 4);

  return (
    <div className="min-h-screen">
      <a className="skip-link btn btn-primary" href="#main">
        {tr("skipMain")}
      </a>
      <aside className="fixed inset-y-0 start-0 z-20 hidden w-60 flex-col border-e border-line bg-deep/95 p-4 md:flex">
        <Link to="/" className="mb-6 flex items-center gap-2">
          <Logo />
          <Wordmark className="text-xl" />
        </Link>
        <nav className="grid gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              data-active={path === item.to}
              className="nav-link"
            >
              <item.icon className="size-5 shrink-0" aria-hidden="true" />
              {tr(item.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto pt-4 text-xs text-muted">
          <p>{tr("copyright")}</p>
          <p className="mt-1">{tr("notABank")}</p>
        </div>
      </aside>

      <div className="md:ps-60">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur md:hidden">
          <Link to="/" className="flex items-center gap-2">
            <Logo size={28} />
            <Wordmark className="text-xl" />
          </Link>
          <UserButton />
        </header>
        <div className="mx-auto flex w-full max-w-5xl items-start justify-between gap-4 px-4 pt-5">
          <div className="hidden md:block" />
          <div className="ms-auto hidden md:block">
            <UserButton />
          </div>
        </div>
        <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-2 md:pb-10">
          {sample ? <p className="card mb-4 text-sm text-muted">{tr("demoBanner")}</p> : null}
          {!bundle.profile.agreementsOk ? (
            <p className="card mb-4 text-sm">
              {tr("agree")}{" "}
              <Link to="/legal" className="text-accent underline-offset-4 hover:underline">
                {tr("viewLegal")}
              </Link>
            </p>
          ) : null}
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-deep/95 px-1 py-1 md:hidden">
        {primary.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs"
            data-active={path === item.to ? "true" : undefined}
          >
            <item.icon className="size-5" aria-hidden="true" />
            <span className="max-w-full truncate">{tr(item.key)}</span>
          </Link>
        ))}
        <button type="button" className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs" onClick={() => setMenu(true)}>
          <Menu className="size-5" aria-hidden="true" />
          <span>{tr("menu")}</span>
        </button>
      </nav>

      {menu ? (
        <div className="fixed inset-0 z-40 bg-bg p-4 md:hidden">
          <div className="mb-4 flex items-center justify-between">
            <Wordmark />
            <button type="button" className="btn" onClick={() => setMenu(false)} aria-label={tr("close")}>
              <X className="size-5" />
            </button>
          </div>
          <div className="grid gap-2">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className="btn justify-start" onClick={() => setMenu(false)}>
                <item.icon className="size-5" aria-hidden="true" />
                {tr(item.key)}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {showTour ? (
        <div className="fixed bottom-24 z-30 w-[min(32rem,calc(100%-2rem))] start-4 md:bottom-6 md:start-64">
          <div className="card">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Logo size={24} />
              <span className="text-sm text-muted">
                {tr("step")} {step + 1} {tr("of")} {TOUR.length}
              </span>
            </div>
            <h2 className="display text-2xl">{tr(TOUR[step].title)}</h2>
            <p className="mt-2 text-muted">{tr(TOUR[step].body)}</p>
            {step === TOUR.length - 1 ? <p className="mt-2">{tr("agree")}</p> : null}
            {step === 1 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(["army", "space", "matrix"] as const).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    className={bundle.profile.theme === theme ? "btn btn-primary" : "btn"}
                    onClick={() => void updateProfile({ data: { theme } }).then(() => refresh())}
                  >
                    {tr(theme === "army" ? "themeArmy" : theme === "space" ? "themeSpace" : "themeMatrix")}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {step > 0 ? (
                <button type="button" className="btn" onClick={() => setStep((n) => n - 1)}>
                  {tr("back")}
                </button>
              ) : null}
              {step < TOUR.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={() => setStep((n) => n + 1)}>
                  {tr("next")}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void updateProfile({ data: { walkthroughDone: true, agreementsOk: true } }).then(() => refresh())}
                >
                  {tr("done")}
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => void updateProfile({ data: { walkthroughDone: true } }).then(() => refresh())}
              >
                {tr("skip")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <p role="status" className="fixed bottom-24 start-4 z-40 max-w-sm card text-sm md:bottom-6 md:start-64">
          {toast in { reportSaved: 1 } ? tr("reportSaved") : toast}
        </p>
      ) : null}
    </div>
  );
}
