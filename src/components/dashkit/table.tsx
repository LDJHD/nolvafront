"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fmt } from "./charts";

const plain = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Charge toutes les pages d'une liste de l'API (20 pages au plus). */
export async function fetchAll(fn: (p: any) => Promise<any>, params: any = {}) {
  const read = (r: any) => (Array.isArray(r.data) ? r.data : r.data?.data || []);
  const first = await fn({ ...params, page: 1 });
  const last = Math.min(20, Number(first.data?.meta?.lastPage ?? first.data?.meta?.last_page ?? 1));
  const rest = await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => fn({ ...params, page: i + 2 })));
  const rows: any[] = [first, ...rest].flatMap(read);
  return { rows, total: Number(first.data?.meta?.total ?? rows.length) };
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (c: string | number) => {
    const s = String(c);
    return `"${(/^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(";")).join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ─────────────── Menu d'actions d'une ligne ─────────────── */
export type Action = { label: string; icon?: string; onClick?: () => void; href?: string; danger?: boolean };
export function RowMenu({ items, label }: { items: (Action | false | null | undefined)[]; label: string }) {
  const list = items.filter(Boolean) as Action[];
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!at) return;
    pop.current?.querySelector<HTMLElement>("a,button")?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.type === "pointerdown" && (pop.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node))) return;
      setAt(null);
      if (e instanceof KeyboardEvent) btn.current?.focus();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [at]);
  if (!list.length) return null;
  const toggle = () => {
    if (at) return setAt(null);
    const r = btn.current!.getBoundingClientRect();
    const h = list.length * 42 + 14;
    setAt({ top: r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
  };
  return (
    <>
      <button ref={btn} type="button" className="dk-dots" aria-label={label} title="Actions" aria-haspopup="menu" aria-expanded={!!at} onClick={toggle}>
        <i className="fi fi-rr-menu-dots-vertical" aria-hidden="true" />
      </button>
      {at &&
        createPortal(
          <div ref={pop} className="dk-pop dk-row-pop" role="menu" style={at}>
            {list.map((a) => {
              const inner = (
                <>
                  {a.icon && <i className={`fi ${a.icon}`} aria-hidden="true" />} {a.label}
                </>
              );
              return a.href ? (
                <Link key={a.label} role="menuitem" href={a.href}>
                  {inner}
                </Link>
              ) : (
                <button
                  key={a.label}
                  type="button"
                  role="menuitem"
                  className={a.danger ? "is-danger" : undefined}
                  onClick={() => {
                    setAt(null);
                    a.onClick?.();
                  }}
                >
                  {inner}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

/* ─────────────── Fiche de détail ─────────────── */
export type Detail = { title: string; sub?: ReactNode; fields: [string, ReactNode][]; footer?: ReactNode };
function Drawer({ detail, onClose }: { detail: Detail; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const fn = useRef(onClose);
  fn.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && fn.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);
  return createPortal(
    <div className="dk-drawer">
      <button type="button" className="dk-drawer-veil" aria-label="Fermer la fiche" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={detail.title} tabIndex={-1}>
        <header>
          <div>
            <h2>{detail.title}</h2>
            {detail.sub}
          </div>
          <button type="button" className="dk-dots" aria-label="Fermer" onClick={onClose}>
            <i className="fi fi-rr-cross-small" aria-hidden="true" />
          </button>
        </header>
        <dl>
          {detail.fields
            .filter(([, v]) => v !== null && v !== undefined && v !== "")
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        {detail.footer && <footer>{detail.footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

/* ─────────────── Petite boîte de saisie ─────────────── */
export function AskDialog({ title, text, label, type = "text", options, initial = "", placeholder, confirm, danger, check, onConfirm, onClose }: { title: string; text?: ReactNode; label?: string; type?: "text" | "number" | "textarea"; options?: [string, string][]; initial?: string; placeholder?: string; confirm: string; danger?: boolean; check?: (v: string) => string; onConfirm: (v: string) => Promise<boolean | void>; onClose: () => void }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,select,textarea,button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);
  const field = { value: v, "aria-invalid": !!err, onChange: (e: { target: { value: string } }) => setV(e.target.value) };
  return createPortal(
    <div className="dk-ask">
      <button type="button" className="dk-drawer-veil" aria-label="Fermer" onClick={onClose} />
      <form
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const bad = check?.(v) || "";
          setErr(bad);
          if (bad) return;
          setBusy(true);
          const ok = await onConfirm(v);
          setBusy(false);
          if (ok !== false) onClose();
        }}
      >
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        {label && (
          <label>
            {label}
            {options ? (
              <select {...field}>
                {options.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            ) : type === "textarea" ? (
              <textarea rows={4} placeholder={placeholder} {...field} />
            ) : (
              <input type={type} placeholder={placeholder} {...field} />
            )}
          </label>
        )}
        {err && (
          <p className="dk-ask-err" role="alert">
            {err}
          </p>
        )}
        <footer>
          <button type="button" className="dk-btn" onClick={onClose}>
            Fermer
          </button>
          <button type="submit" className={`dk-btn ${danger ? "is-danger" : "is-main"}`} disabled={busy}>
            {busy ? "Envoi…" : confirm}
          </button>
        </footer>
      </form>
    </div>,
    document.body
  );
}

/* ─────────────── Tableau de gestion ─────────────── */
export type Column<T> = {
  key: string;
  label: string;
  /** Valeur brute : tri, recherche et export */
  value?: (row: T) => string | number | null | undefined;
  /** Valeur exportée si elle diffère de la valeur de tri (dates) */
  text?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  num?: boolean;
};
export type Filter<T> = { key: string; label: string; options: [string, string][]; value: (row: T) => string };

export function DataTable<T extends { id: number | string }>({ rows, total, columns, filters = [], name, empty, error, detail, actions, size = 12 }: { rows: T[] | null; total?: number; columns: Column<T>[]; filters?: Filter<T>[]; name: string; empty: ReactNode; error?: string; detail?: (row: T) => Detail; actions?: ReactNode; size?: number }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<T["id"] | null>(null);

  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    let out = (rows || []).filter((r) => {
      if (filters.some((f) => sel[f.key] && f.value(r) !== sel[f.key])) return false;
      if (!words.length) return true;
      const hay = plain(columns.map((c) => `${c.value?.(r) ?? ""} ${c.text?.(r) ?? ""}`).join(" "));
      return words.every((w) => hay.includes(w));
    });
    const col = sort && columns.find((c) => c.key === sort.key);
    if (col?.value)
      out = [...out].sort((a, b) => {
        const x = col.value!(a) ?? "";
        const y = col.value!(b) ?? "";
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr", { numeric: true })) * sort!.dir;
      });
    return out;
  }, [rows, q, sel, sort, columns, filters]);

  const pages = Math.max(1, Math.ceil(shown.length / size));
  const cur = Math.min(page, pages);
  const view = shown.slice((cur - 1) * size, cur * size);
  const opened = openId !== null && detail ? (rows || []).find((r) => r.id === openId) : null;
  const filtered = !!q || Object.values(sel).some(Boolean);

  return (
    <section className="dk-card dk-data">
      <div className="dk-data-bar">
        <label className="dk-data-search">
          <i className="fi fi-rr-search" aria-hidden="true" />
          <input
            type="search"
            value={q}
            placeholder="Rechercher dans la liste"
            aria-label="Rechercher dans la liste"
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {filters.map((f) => (
          <select
            key={f.key}
            aria-label={f.label}
            value={sel[f.key] || ""}
            onChange={(e) => {
              setSel({ ...sel, [f.key]: e.target.value });
              setPage(1);
            }}
          >
            <option value="">{f.label}</option>
            {f.options.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        ))}
        <div className="dk-data-actions">
          <button
            type="button"
            className="dk-btn"
            disabled={!shown.length}
            onClick={() => {
              const cols = columns.filter((c) => c.value || c.text);
              downloadCsv(name, [cols.map((c) => c.label), ...shown.map((r) => cols.map((c) => c.text?.(r) ?? c.value?.(r) ?? ""))]);
            }}
          >
            <i className="fi fi-rr-download" aria-hidden="true" /> Exporter
          </button>
          {actions}
        </div>
      </div>
      {error && <p className="dk-alert">{error}</p>}
      {rows === null ? (
        <div className="dk-skeleton" role="status" aria-label="Chargement" />
      ) : !shown.length ? (
        <div className="dk-empty-box">
          <i className="fi fi-rr-inbox" aria-hidden="true" />
          {filtered ? <p>Aucun résultat avec ces critères.</p> : empty}
        </div>
      ) : (
        <div className="dk-data-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((c) => {
                  const on = sort?.key === c.key;
                  return (
                    <th key={c.key} className={c.num ? "is-num" : undefined} aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}>
                      {c.value && c.label ? (
                        <button type="button" onClick={() => setSort(on && sort!.dir === -1 ? null : { key: c.key, dir: on ? -1 : 1 })}>
                          {c.label}
                          <span aria-hidden="true">{on ? (sort!.dir === 1 ? "↑" : "↓") : "↕"}</span>
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  );
                })}
                {detail && <th aria-label="Fiche" />}
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.id}>
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.label} className={c.num ? "is-num" : undefined}>
                      {c.render ? c.render(r) : (c.text?.(r) ?? c.value?.(r) ?? "—")}
                    </td>
                  ))}
                  {detail && (
                    <td className="dk-data-open">
                      <button type="button" className="dk-btn" onClick={() => setOpenId(r.id)}>
                        Détails
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!!shown.length && (
        <div className="dk-data-foot">
          <span>
            {fmt((cur - 1) * size + 1)} à {fmt(Math.min(cur * size, shown.length))} sur {fmt(shown.length)}
            {!filtered && total && total > shown.length ? ` (les plus récents sur ${fmt(total)})` : ""}
          </span>
          {pages > 1 && (
            <div>
              <button type="button" className="dk-btn" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>
                Précédent
              </button>
              <span>
                {cur} / {pages}
              </span>
              <button type="button" className="dk-btn" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>
                Suivant
              </button>
            </div>
          )}
        </div>
      )}
      {opened && <Drawer detail={detail!(opened)} onClose={() => setOpenId(null)} />}
    </section>
  );
}
