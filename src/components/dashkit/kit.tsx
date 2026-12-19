"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Kpi } from "@/lib/stats";
import { C, type Series, Spark, TimeChart, bucketLabel, fmt } from "./charts";
import "@/styles/nolva-dashboard.css";

/* ─────────────── Période ─────────────── */
const iso = (offset = 0) => new Date(Date.now() + 3600_000 + offset * 864e5).toISOString().slice(0, 10); // jour du Bénin
const PRESETS: [string, string, number][] = [
  ["1", "Aujourd’hui", 1],
  ["7", "7 jours", 7],
  ["30", "30 jours", 30],
  ["90", "90 jours", 90],
  ["365", "12 mois", 365],
];
const GROUPS: [string, string, number, number][] = [
  // clé, libellé, durée minimale et maximale utiles
  ["day", "Jour", 2, 400],
  ["week", "Semaine", 8, 1100],
  ["month", "Mois", 32, 1100],
];
export type Range = { preset: string; from: string; to: string; group: string };

/** Charge des statistiques pour une période ; garde l'affichage précédent pendant l'actualisation. */
export function useStats(fetcher: (p: { from: string; to: string; group?: string }) => Promise<any>, start = "30") {
  const first = PRESETS.find((p) => p[0] === start) || PRESETS[2];
  const [range, setRange] = useState<Range>(() => ({ preset: first[0], from: iso(1 - first[2]), to: iso(), group: "" }));
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const seq = useRef(0);
  const fn = useRef(fetcher);
  fn.current = fetcher;
  const load = useCallback(async () => {
    const id = ++seq.current;
    setBusy(true);
    setError("");
    try {
      const r = await fn.current({ from: range.from, to: range.to, group: range.group || undefined });
      if (id === seq.current) setData(r.data);
    } catch (e: any) {
      if (id === seq.current) setError(e?.response?.data?.message || "Statistiques indisponibles pour le moment.");
    } finally {
      if (id === seq.current) setBusy(false);
    }
  }, [range]);
  useEffect(() => {
    load();
  }, [load]);
  return { range, setRange, data, busy, error, reload: load };
}

export function PeriodBar({ range, setRange, group, busy, onReload, children }: { range: Range; setRange: (r: Range) => void; group?: string; busy?: boolean; onReload?: () => void; children?: ReactNode }) {
  const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 864e5) + 1;
  const groups = GROUPS.filter(([, , min, max]) => days >= min && days <= max);
  const setDates = (from: string, to: string) => from && to && setRange({ preset: "custom", from: from > to ? to : from, to, group: "" });
  return (
    <div className="dk-period" role="group" aria-label="Période analysée">
      <div className="dk-seg">
        {PRESETS.map(([k, l, n]) => (
          <button key={k} type="button" aria-pressed={range.preset === k} onClick={() => setRange({ preset: k, from: iso(1 - n), to: iso(), group: "" })}>
            {l}
          </button>
        ))}
      </div>
      <div className="dk-dates">
        <label>
          Du <input type="date" value={range.from} max={range.to} onChange={(e) => setDates(e.target.value, range.to)} />
        </label>
        <label>
          au <input type="date" value={range.to} min={range.from} max={iso()} onChange={(e) => setDates(range.from, e.target.value)} />
        </label>
      </div>
      {groups.length > 1 && (
        <div className="dk-seg" aria-label="Regrouper par">
          {groups.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={group === k} onClick={() => setRange({ ...range, group: k })}>
              {l}
            </button>
          ))}
        </div>
      )}
      {onReload && (
        <button type="button" className="dk-icon-btn" onClick={onReload} disabled={busy} aria-label="Actualiser" title="Actualiser">
          <i className="fi fi-rr-refresh" aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}

/* ─────────────── Indicateurs ─────────────── */
export function KpiCard({ label, icon, kpi, value, format = fmt, hint, spark, color, onClick }: { label: string; icon: string; kpi?: Kpi; value?: number | string; format?: (n: number) => string; hint?: ReactNode; spark?: number[]; color?: string; onClick?: () => void }) {
  let delta: ReactNode = null;
  if (kpi) {
    const { value: v, prev } = kpi;
    if (!prev && v > 0) delta = <span className="dk-delta is-up">Nouveau</span>;
    else if (prev) {
      const pct = Math.round(((v - prev) / prev) * 100);
      delta = (
        <span className={`dk-delta ${pct > 0 ? "is-up" : pct < 0 ? "is-down" : ""}`}>
          {pct > 0 ? "▲" : pct < 0 ? "▼" : "="} {Math.abs(pct)} %
        </span>
      );
    }
  }
  const body = (
    <>
      <span className="dk-kpi-top">
        <i className={`fi ${icon}`} aria-hidden="true" />
        {label}
      </span>
      <strong>{kpi ? format(kpi.value) : typeof value === "number" ? format(value) : (value ?? "—")}</strong>
      <span className="dk-kpi-foot">
        {delta}
        <small>{hint ?? (kpi ? `Période précédente : ${format(kpi.prev)}` : "")}</small>
      </span>
      {spark && <Spark values={spark} color={color} />}
    </>
  );
  return onClick ? (
    <button type="button" className="dk-kpi" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="dk-kpi">{body}</div>
  );
}

export function Card({ title, sub, action, children, span }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode; span?: 2 | 3 }) {
  return (
    <section className={`dk-card${span ? ` dk-span-${span}` : ""}`}>
      <header>
        <div>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function downloadCsv(name: string, rows: (string | number)[][]) {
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

/** Graphique dans le temps avec vue tableau et export Excel (CSV). */
export function TrendCard({ title, sub, keys, group, series, type, format = fmt, span, file }: { title: string; sub?: ReactNode; keys: string[]; group: string; series: Series[]; type?: "line" | "bars"; format?: (n: number) => string; span?: 2 | 3; file: string }) {
  const [table, setTable] = useState(false);
  const empty = series.every((s) => s.values.every((v) => !v));
  return (
    <Card
      title={title}
      sub={sub}
      span={span}
      action={
        <div className="dk-card-tools">
          <button type="button" aria-pressed={table} onClick={() => setTable((t) => !t)}>
            {table ? "Graphique" : "Tableau"}
          </button>
          <button type="button" onClick={() => downloadCsv(file, [["Période", ...series.map((s) => s.name)], ...keys.map((k, i) => [bucketLabel(k, group, true), ...series.map((s) => s.values[i] || 0)])])}>
            Exporter
          </button>
        </div>
      }
    >
      {table ? (
        <div className="dk-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Période</th>
                {series.map((s) => (
                  <th key={s.name}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keys.map((k, i) => (
                <tr key={k}>
                  <td>{bucketLabel(k, group, true)}</td>
                  {series.map((s) => (
                    <td key={s.name}>{format(s.values[i] || 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <TimeChart keys={keys} group={group} series={series} type={type} format={format} label={title} />
          {empty && <p className="dk-empty-note">Aucune donnée sur cette période.</p>}
        </>
      )}
    </Card>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="dk-progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i style={{ width: `${value}%`, background: value >= 80 ? C.teal : value >= 50 ? C.gold : C.rose }} />
    </div>
  );
}

/** Liste d'actions à traiter. */
export function TodoList({ items }: { items: { label: string; count: number; icon: string; hint?: string; onClick?: () => void; href?: string }[] }) {
  const live = items.filter((i) => i.count > 0);
  if (!live.length)
    return (
      <p className="dk-empty">
        <i className="fi fi-rr-check" aria-hidden="true" /> Tout est à jour.
      </p>
    );
  return (
    <ul className="dk-todo">
      {live.map((i) => {
        const inner = (
          <>
            <i className={`fi ${i.icon}`} aria-hidden="true" />
            <span>
              {i.label}
              {i.hint && <small>{i.hint}</small>}
            </span>
            <strong>{fmt(i.count)}</strong>
          </>
        );
        return <li key={i.label}>{i.href ? <Link href={i.href}>{inner}</Link> : <button type="button" onClick={i.onClick}>{inner}</button>}</li>;
      })}
    </ul>
  );
}

export function StatsFrame({ busy, error, ready, children }: { busy: boolean; error: string; ready: boolean; children: ReactNode }) {
  if (error && !ready) return <p className="dk-alert">{error}</p>;
  if (!ready) return <div className="dk-skeleton" role="status" aria-label="Chargement des statistiques" />;
  return (
    <div style={{ opacity: busy ? 0.55 : 1, transition: "opacity .15s" }} aria-busy={busy}>
      {error && <p className="dk-alert">{error}</p>}
      {children}
    </div>
  );
}

/* ─────────────── Structure : menu latéral et contenu ─────────────── */
export type NavItem = { key: string; label: string; icon: string; badge?: number; href?: string };
export type NavGroup = { title?: string; items: NavItem[] };

export function DashShell({ space, name, avatar, nav, active, onSelect, title, sub, actions, children }: { space: string; name: string; avatar?: string | null; nav: NavGroup[]; active: string; onSelect?: (key: string) => void; title: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const pending = nav.reduce((n, g) => n + g.items.reduce((m, i) => m + (i.badge || 0), 0), 0);
  return (
    <div className={`dk nv-scope${open ? " is-open" : ""}`}>
      <button type="button" className="dk-veil" aria-label="Fermer le menu" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
      <aside className="dk-side">
        <div className="dk-who">
          {avatar ? <img src={avatar} alt="" /> : <span aria-hidden="true">{(name || "N").trim().charAt(0).toUpperCase()}</span>}
          <div>
            <strong>{name}</strong>
            <small>{space}</small>
          </div>
        </div>
        <nav aria-label={`Menu ${space}`}>
          {nav.map((g, gi) => (
            <div key={g.title || gi}>
              {g.title && <p>{g.title}</p>}
              {g.items.map((i) => {
                const inner = (
                  <>
                    <i className={`fi ${i.icon}`} aria-hidden="true" />
                    <span>{i.label}</span>
                    {!!i.badge && <b>{i.badge}</b>}
                  </>
                );
                const props = { className: active === i.key ? "is-active" : undefined, "aria-current": active === i.key ? ("page" as const) : undefined };
                return i.href ? (
                  <Link key={i.key} href={i.href} {...props}>
                    {inner}
                  </Link>
                ) : (
                  <button
                    key={i.key}
                    type="button"
                    {...props}
                    onClick={() => {
                      onSelect?.(i.key);
                      setOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    {inner}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="dk-main">
        <div className="dk-head">
          <button type="button" className="dk-menu-btn" aria-expanded={open} onClick={() => setOpen(true)}>
            <i className="fi fi-rr-menu-burger" aria-hidden="true" /> Menu
            {pending > 0 && <b>{pending}</b>}
          </button>
          <div className="dk-head-text">
            <h1>{title}</h1>
            {sub && <p>{sub}</p>}
          </div>
          {actions && <div className="dk-head-actions">{actions}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Onglet courant synchronisé avec l'adresse (?tab=…) : lien direct et retour du navigateur. */
export function useTab(allowed: string[], initial: string) {
  const asked = useSearchParams().get("tab");
  const tab = asked && allowed.includes(asked) ? asked : initial;
  const go = useCallback(
    (t: string) => {
      const u = new URL(window.location.href);
      if (t === initial) u.searchParams.delete("tab");
      else u.searchParams.set("tab", t);
      // Next synchronise useSearchParams avec l'historique du navigateur
      window.history.pushState(null, "", u);
      window.scrollTo({ top: 0 });
    },
    [initial]
  );
  return [tab, go] as const;
}

export function Pager({ meta, onPage }: { meta: any; onPage: (p: number) => void }) {
  const cur = Number(meta?.currentPage ?? meta?.current_page ?? 1);
  const last = Number(meta?.lastPage ?? meta?.last_page ?? 1);
  if (last <= 1) return null;
  return (
    <div className="dk-pager">
      <button type="button" disabled={cur <= 1} onClick={() => onPage(cur - 1)}>
        Précédent
      </button>
      <span>
        Page {cur} sur {last} · {fmt(Number(meta?.total || 0))} au total
      </span>
      <button type="button" disabled={cur >= last} onClick={() => onPage(cur + 1)}>
        Suivant
      </button>
    </div>
  );
}
