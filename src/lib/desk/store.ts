import { create } from "zustand";
import { en } from "@/lib/i18n/en";
import { t, type Key } from "@/lib/i18n";
import { loadDesk } from "./api";
import type { Bundle } from "./types";

type DeskStore = {
  bundle: Bundle | null;
  loading: boolean;
  error: string | null;
  toast: string | null;
  refresh: () => Promise<void>;
  setToast: (toast: string | null) => void;
};

let inflight: Promise<void> | null = null;

export const useDesk = create<DeskStore>((set) => ({
  bundle: null,
  loading: false,
  error: null,
  toast: null,
  setToast: (toast) => set({ toast }),
  refresh: () => {
    if (inflight) return inflight;
    set({ loading: true, error: null });
    inflight = (async () => {
      try {
        const bundle = await loadDesk();
        set({ bundle, loading: false, error: null });
        try {
          localStorage.setItem("js-theme", bundle.profile.theme);
          localStorage.setItem("js-lang", bundle.profile.language);
        } catch {
          /* private mode */
        }
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : "retry",
        });
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  },
}));

export function useLang() {
  return useDesk((s) => s.bundle?.profile.language ?? "en");
}

export function useT() {
  const lang = useLang();
  return (key: Key) => t(lang, key);
}

export function explain(err: unknown, lang: string): string {
  const message = err instanceof Error ? err.message : "";
  if (message && message in en) return t(lang, message as Key);
  if (message === "Unauthorized") return t(lang, "ruleAuth");
  return message || t(lang, "retry");
}
