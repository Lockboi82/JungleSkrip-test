import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { t, dirFor } from "@/lib/i18n";
import { Logo, Wordmark } from "@/components/bits";
import { InstallApp } from "@/components/install-app";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in · JungleSkrip" }] }),
  component: Login,
});

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lang, setLang] = useState("en");

  useEffect(() => {
    const storedLang = localStorage.getItem("js-lang") || "en";
    const theme = localStorage.getItem("js-theme") || "army";
    setLang(storedLang);
    document.documentElement.lang = storedLang;
    document.documentElement.dir = dirFor(storedLang);
    if (theme === "army" || theme === "space" || theme === "matrix") {
      document.documentElement.dataset.theme = theme;
    }
  }, []);

  const tr = (key: Parameters<typeof t>[1]) => t(lang, key);

  if (isPending) {
    return (
      <main className="grid min-h-screen place-items-center">
        <Logo size={48} />
      </main>
    );
  }
  if (user) return <Navigate to="/" />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError(tr("passwordShort"));
      return;
    }
    setPending(true);
    try {
      const result =
        mode === "up"
          ? await authClient.signUp.email({ email, password, name, callbackURL: "/" })
          : await authClient.signIn.email({ email, password, callbackURL: "/" });
      const message = result.error?.message;
      if (message) {
        setError(message);
        setPending(false);
        return;
      }
      window.location.assign("/");
    } catch {
      setError(tr("authFailed"));
      setPending(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-5xl items-center gap-8 px-4 py-10 md:grid-cols-2">
      <section>
        <Logo size={64} />
        <div className="mt-4">
          <Wordmark className="text-4xl" />
        </div>
        <p className="mt-4 max-w-md text-muted">{tr("oneLoginNote")}</p>
        <p className="mt-6 text-sm text-muted">{tr("copyright")}</p>
        <p className="text-sm text-muted">{tr("notABank")}</p>
        <div className="mt-6">
          <InstallApp tr={tr} />
        </div>
      </section>
      <section className="card grid gap-3">
        <h1 className="display text-3xl">{tr("signInTitle")}</h1>
        <p className="text-muted">{tr("signInLead")}</p>
        {authEnabled ? (
          <form className="grid gap-3" onSubmit={submit}>
            {mode === "up" ? (
              <label className="block">
                <span className="label">{tr("yourName")}</span>
                <input className="field" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
            ) : null}
            <label className="block">
              <span className="label">{tr("email")}</span>
              <input className="field" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            <label className="block">
              <span className="label">{tr("password")}</span>
              <input
                className="field"
                required
                type="password"
                value={password}
                minLength={8}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "up" ? "new-password" : "current-password"}
              />
            </label>
            {error ? (
              <p className="text-sm text-bad" role="alert">
                {error}
              </p>
            ) : null}
            <button className="btn btn-primary" type="submit" disabled={pending}>
              {pending ? tr("working") : mode === "up" ? tr("createAccount") : tr("signIn")}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setMode(mode === "up" ? "in" : "up");
                setError("");
              }}
            >
              {mode === "up" ? tr("haveAccount") : tr("needAccount")}
            </button>
          </form>
        ) : (
          <p className="text-sm text-muted">{tr("loading")}</p>
        )}
        {authEnabled
          ? GROK_PROVIDERS.map((provider) => (
              <button
                key={provider.providerId}
                type="button"
                className="btn"
                onClick={() => signIn(provider.providerId, { callbackURL: "/" })}
              >
                {provider.providerId === "grok-x" ? tr("continueX") : tr("continueGoogle")}
              </button>
            ))
          : null}
      </section>
    </main>
  );
}
