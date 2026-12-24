import { useEffect, useState } from "react";
import type { Key } from "@/lib/i18n";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
};

export function InstallApp({ tr }: { tr: (key: Key) => string }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true);
    setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent));
    function onPrompt(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    function onInstalled() {
      setInstalled(true);
      setPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <section className="card grid gap-3">
      <h2 className="display text-2xl">{tr("installTitle")}</h2>
      <p className="text-muted">{tr("installLead")}</p>
      {installed ? <p>{tr("installReady")}</p> : null}
      {prompt && !installed ? (
        <button
          type="button"
          className="btn btn-primary w-fit"
          onClick={() => {
            void prompt.prompt().finally(() => setPrompt(null));
          }}
        >
          {tr("installAction")}
        </button>
      ) : null}
      {ios && !installed ? (
        <a className="btn w-fit" href="/?install=1&platform=ios">
          {tr("installIos")}
        </a>
      ) : null}
      <p className="text-sm text-muted">{tr("installOther")}</p>
    </section>
  );
}
