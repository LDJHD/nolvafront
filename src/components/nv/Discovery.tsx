"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

/* ─── Filtres conservés dans l'adresse de la page (retour de fiche, partage) ─── */
export function useQueryState() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const sp = useSearchParams();
  const qs = sp?.toString() || "";

  const get = useCallback((k: string) => sp?.get(k) || "", [sp]);

  const set = useCallback(
    (patch: Record<string, string | number | null | undefined>, keepPage = false) => {
      const p = new URLSearchParams(qs);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") p.delete(k);
        else p.set(k, String(v));
      }
      if (!keepPage && !("n" in patch)) p.delete("n");
      const s = p.toString();
      router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false });
    },
    [qs, pathname, router]
  );

  const clear = useCallback(
    (keep: string[] = []) => {
      const p = new URLSearchParams();
      for (const k of keep) if (sp?.get(k)) p.set(k, sp.get(k)!);
      const s = p.toString();
      router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false });
    },
    [sp, pathname, router]
  );

  return { get, set, clear, qs, pathname };
}

/** Restaure la position de défilement au retour d'une fiche (mêmes filtres). */
export function useScrollRestore(key: string, ready: boolean) {
  const restored = useRef(false);
  useEffect(() => {
    const storageKey = `nv-scroll:${key}`;
    let t: any;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        try {
          sessionStorage.setItem(storageKey, String(window.scrollY));
        } catch {}
      }, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
    };
  }, [key]);

  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    try {
      const y = Number(sessionStorage.getItem(`nv-scroll:${key}`) || 0);
      if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
    } catch {}
  }, [ready, key]);
}

/* ─── Onglets Événements / Salles / Prestataires ─── */
export function DiscoveryTabs({ active }: { active: "evenements" | "salles" | "prestataires" }) {
  const tabs = [
    { key: "evenements", label: "Événements", href: "/evenements" },
    { key: "salles", label: "Salles", href: "/salles" },
    { key: "prestataires", label: "Prestataires", href: "/prestataires" },
  ];
  return (
    <nav className="nv-tabs" aria-label="Rubriques">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} className={active === t.key ? "is-active" : undefined} aria-current={active === t.key ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="nv-chip" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}

/** Champ de recherche libre validé à l'envoi (pas de requête à chaque frappe). */
export function SearchBox({
  value,
  placeholder,
  onSubmit,
  label,
}: {
  value: string;
  placeholder: string;
  label: string;
  onSubmit: (v: string) => void;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <form
      className="nv-discovery-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v.trim());
      }}
    >
      <label className="nv-sr-only" htmlFor="nv-disc-q">
        {label}
      </label>
      <input id="nv-disc-q" className="nv-input" type="search" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="nv-btn nv-btn-violet">
        Rechercher
      </button>
    </form>
  );
}

/* ─── Panneau « Tous les filtres » (droite sur ordinateur, bas sur smartphone) ─── */
export function FilterDrawer({
  open,
  onClose,
  onApply,
  onReset,
  count,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  count?: number | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("input,select,button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="nv-drawer-backdrop" onClick={onClose} />
      <div className="nv-drawer nv-scope" role="dialog" aria-modal="true" aria-labelledby="nv-drawer-title" ref={ref}>
        <div className="nv-drawer-head">
          <h2 id="nv-drawer-title">Tous les filtres</h2>
          <button type="button" className="nv-btn nv-btn-ghost" onClick={onClose} aria-label="Fermer les filtres">
            ✕
          </button>
        </div>
        <div className="nv-drawer-body">{children}</div>
        <div className="nv-drawer-foot">
          <button type="button" className="nv-btn nv-btn-outline" onClick={onReset}>
            Tout effacer
          </button>
          <button type="button" className="nv-btn nv-btn-gold" onClick={onApply}>
            Voir les résultats{typeof count === "number" ? "" : ""}
          </button>
        </div>
      </div>
    </>
  );
}

export type Applied = { key: string; label: string; onRemove: () => void };

export function ResultsBar({ count, noun, applied, onClearAll, loading }: { count: number | null; noun: [string, string]; applied: Applied[]; onClearAll: () => void; loading?: boolean }) {
  return (
    <div className="nv-results-bar">
      <div className="nv-applied">
        <span className="nv-results-count" aria-live="polite">
          {loading || count === null ? "Recherche…" : `${count} ${count > 1 ? noun[1] : noun[0]}`}
        </span>
        {applied.map((a) => (
          <span key={a.key} className="nv-badge">
            {a.label}
            <button type="button" onClick={a.onRemove} aria-label={`Retirer le filtre ${a.label}`}>
              ×
            </button>
          </span>
        ))}
      </div>
      {applied.length > 0 && (
        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={onClearAll}>
          Tout effacer
        </button>
      )}
    </div>
  );
}

export function EmptyState({ message, actions }: { message: string; actions: { label: string; onClick: () => void }[] }) {
  return (
    <div className="nv-empty" role="status">
      <p>{message}</p>
      {actions.length > 0 && (
        <div className="nv-empty-actions">
          {actions.map((a) => (
            <button key={a.label} type="button" className="nv-btn nv-btn-outline" onClick={a.onClick}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div className="nv-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  );
}
