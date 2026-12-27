import { useEffect, useState, type ReactNode } from "react";
import { explain, useDesk, useLang, useT } from "@/lib/desk/store";
import type { Key } from "@/lib/i18n";
import type { Permit } from "@/lib/desk/types";

export function Logo({ size = 32 }: { size?: number }) {
  return <img src="/logo.png" width={size} height={size} alt="" className="shrink-0 rounded-md" />;
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`display inline-flex items-start gap-1 text-2xl tracking-wide ${className}`}>
      JungleSkrip
      <sup className="mt-1 text-xs text-accent">™</sup>
    </span>
  );
}

export function PageHead({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="mb-5 flex max-w-3xl gap-3">
      <Logo size={40} />
      <div className="min-w-0">
        <h1 className="display text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-2 text-muted">{lead}</p>
      </div>
    </header>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function ScopeFields({
  value,
  onChange,
}: {
  value: Omit<Permit, "accepted">;
  onChange: (next: Omit<Permit, "accepted">) => void;
}) {
  const tr = useT();
  const rows: { key: keyof Omit<Permit, "accepted">; label: Key }[] = [
    { key: "read", label: "scopeRead" },
    { key: "edit", label: "scopeEdit" },
    { key: "control", label: "scopeControl" },
  ];
  return (
    <div className="grid gap-1">
      {rows.map((row) => (
        <label key={row.key} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5"
            checked={value[row.key]}
            onChange={(event) => onChange({ ...value, [row.key]: event.target.checked })}
          />
          <span>{tr(row.label)}</span>
        </label>
      ))}
    </div>
  );
}

export function Consent({
  open,
  title,
  body,
  confirmLabel,
  pending,
  onCancel,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const tr = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/55 p-4 sm:place-items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-title"
        className="card w-full max-w-md shadow-none"
      >
        <div className="mb-3 flex items-center gap-3">
          <Logo size={28} />
          <h2 id="consent-title" className="display text-2xl">
            {title}
          </h2>
        </div>
        <p className="text-muted">{body}</p>
        {children}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" disabled={pending} onClick={onConfirm}>
            {pending ? tr("working") : confirmLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            {tr("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function useAct() {
  const refresh = useDesk((s) => s.refresh);
  const lang = useLang();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(explain(err, lang));
    } finally {
      setPending(false);
    }
  }
  return { pending, error, setError, run };
}

export function Note({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="text-sm text-bad" role="alert">
      {children}
    </p>
  );
}
