"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { C, type Series, TimeChart, bucketLabel, fmt } from "./charts";
import { downloadCsv } from "./table";

/* ─────────────── Personne ─────────────── */
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
export function Face({ name, photo }: { name: string; photo?: string | null }) {
  const letters = name
    .split(/\s+/)
    .filter((w) => /^[\p{L}\d]/u.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return photo ? (
    <img className="dk-face" src={photo} alt="" />
  ) : (
    <i className={`dk-face is-${hash(name) % 5}`} aria-hidden="true">
      {letters || "?"}
    </i>
  );
}
export function Person({ name, sub, photo }: { name: string; sub?: ReactNode; photo?: string | null }) {
  return (
    <div className="dk-person">
      <Face name={name} photo={photo} />
      <div>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

/* ─────────────── Graphique principal à onglets ─────────────── */
export type Metric = { key: string; label: string; value: number; format?: (n: number) => string; type?: "line" | "bars"; series: Series[]; file: string };
export function FocusCard({ title, sub, keys, group, metrics }: { title: string; sub?: ReactNode; keys: string[]; group: string; metrics: Metric[] }) {
  const [on, setOn] = useState(metrics[0].key);
  const [table, setTable] = useState(false);
  const m = metrics.find((x) => x.key === on) || metrics[0];
  const format = m.format || fmt;
  const empty = m.series.every((s) => s.values.every((v) => !v));
  return (
    <section className="dk-card dk-focus dk-span-2">
      <header>
        <div>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        <div className="dk-card-tools">
          <button type="button" aria-pressed={table} onClick={() => setTable((t) => !t)}>
            {table ? "Graphique" : "Tableau"}
          </button>
          <button type="button" onClick={() => downloadCsv(m.file, [["Période", ...m.series.map((s) => s.name)], ...keys.map((k, i) => [bucketLabel(k, group, true), ...m.series.map((s) => s.values[i] || 0)])])}>
            Exporter
          </button>
        </div>
      </header>
      <div className="dk-metrics" role="group" aria-label="Mesure affichée">
        {metrics.map((x) => (
          <button key={x.key} type="button" aria-pressed={x.key === m.key} onClick={() => setOn(x.key)}>
            <span>{x.label}</span>
            <strong>{(x.format || fmt)(x.value)}</strong>
          </button>
        ))}
      </div>
      {empty ? (
        <div className="dk-empty-box is-flat">
          <i className="fi fi-rr-chart-line-up" aria-hidden="true" />
          <p>Aucune donnée sur cette période. Essayez une période plus longue.</p>
        </div>
      ) : table ? (
        <div className="dk-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Période</th>
                {m.series.map((s) => (
                  <th key={s.name}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keys.map((k, i) => (
                <tr key={k}>
                  <td>{bucketLabel(k, group, true)}</td>
                  {m.series.map((s) => (
                    <td key={s.name}>{format(s.values[i] || 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <TimeChart key={m.key} keys={keys} group={group} series={m.series} type={m.type} format={format} height={300} label={m.label} />
      )}
    </section>
  );
}

/* ─────────────── Jauge en demi-cercle ─────────────── */
export function Gauge({ value, label, children }: { value: number; label: string; children?: ReactNode }) {
  const v = Math.min(100, Math.max(0, Math.round(value)));
  const L = Math.PI * 80;
  return (
    <div className="dk-gauge">
      <svg viewBox="0 0 200 116" role="img" aria-label={`${label} : ${v} %`}>
        <path d="M20,104 A80,80 0 0 1 180,104" fill="none" stroke="#ECE6F4" strokeWidth="18" strokeLinecap="round" />
        {v > 0 && <path d="M20,104 A80,80 0 0 1 180,104" fill="none" stroke={C.violet} strokeWidth="18" strokeLinecap="round" strokeDasharray={`${(v / 100) * L} ${L * 2}`} />}
        <text x="100" y="96" textAnchor="middle">
          {v} %
        </text>
      </svg>
      <p>{label}</p>
      {children}
    </div>
  );
}

/* ─────────────── Portefeuille ─────────────── */
export function Wallet({ title, label, amount, hint, lines, action }: { title: string; label: string; amount: string; hint?: string; lines: [string, string][]; action?: ReactNode }) {
  return (
    <section className="dk-card dk-wallet">
      <header>
        <div>
          <h3>{title}</h3>
        </div>
        {action}
      </header>
      <div className="dk-wallet-main">
        <span>{label}</span>
        <strong>{amount}</strong>
        {hint && <small>{hint}</small>}
      </div>
      <dl>
        {lines.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ─────────────── Raccourcis ─────────────── */
export type Shortcut = { label: string; hint?: string; icon: string; href?: string; onClick?: () => void; blank?: boolean };
export function Shortcuts({ items }: { items: Shortcut[] }) {
  return (
    <div className="dk-shortcuts" role="group" aria-label="Actions rapides">
      {items.map((i) => {
        const inner = (
          <>
            <i className={`fi ${i.icon}`} aria-hidden="true" />
            <span>
              <strong>{i.label}</strong>
              {i.hint && <small>{i.hint}</small>}
            </span>
          </>
        );
        return i.href ? (
          <Link key={i.label} href={i.href} target={i.blank ? "_blank" : undefined}>
            {inner}
          </Link>
        ) : (
          <button key={i.label} type="button" onClick={i.onClick}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

/** Chiffres de situation, sans période. */
export function Tiles({ items }: { items: { label: string; value: ReactNode; onClick?: () => void }[] }) {
  return (
    <div className="dk-tiles">
      {items.map((i) => {
        const inner = (
          <>
            <strong>{i.value}</strong>
            <span>{i.label}</span>
          </>
        );
        return i.onClick ? (
          <button key={i.label} type="button" onClick={i.onClick}>
            {inner}
          </button>
        ) : (
          <div key={i.label}>{inner}</div>
        );
      })}
    </div>
  );
}

/** Dates à venir. */
export function Agenda({ items, empty }: { items: { id: number | string; date: string; title: ReactNode; sub?: ReactNode; end?: ReactNode }[]; empty: ReactNode }) {
  if (!items.length) return <div className="dk-empty">{empty}</div>;
  return (
    <ul className="dk-agenda">
      {items.map((i) => {
        const at = new Date(`${i.date.slice(0, 10)}T12:00:00Z`);
        return (
          <li key={i.id}>
            <span className="dk-day">
              <b>{at.getUTCDate()}</b>
              {at.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" })}
            </span>
            <div>
              <strong>{i.title}</strong>
              {i.sub && <small>{i.sub}</small>}
            </div>
            {i.end}
          </li>
        );
      })}
    </ul>
  );
}
