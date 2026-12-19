"use client";

import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Slice } from "@/lib/stats";

/** Couleurs de séries dans un ordre fixe (contraste et daltonisme vérifiés sur fond blanc). */
export const C = { violet: "#6B3FA0", gold: "#B98A1D", teal: "#1F8A70", blue: "#2F6FB5", rose: "#D1495B" };
export const ORDER = [C.violet, C.gold, C.teal, C.blue, C.rose];
const REST = "#8C8398";

export const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString("fr-FR");
export const money = (n: number) => `${fmt(n)} FCFA`;
const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : n >= 1e4 ? `${(n / 1e3).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k` : n.toLocaleString("fr-FR");

const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const d = (iso: string, o: Intl.DateTimeFormatOptions) => utc(iso).toLocaleDateString("fr-FR", { timeZone: "UTC", ...o });

export function bucketLabel(key: string, group: string, long = false) {
  if (group === "hour") return `${Number(key.slice(11, 13))} h`;
  if (group === "month") return d(key, { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" });
  if (group === "week") return `${long ? "Semaine du " : ""}${d(key, { day: "numeric", month: long ? "long" : "short" })}`;
  return d(key, long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
}

function ticks(max: number) {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw && Number.isInteger(s)) || Math.ceil(raw));
  const out = [0];
  while (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}

/** Courbe lissée qui ne dépasse jamais les valeurs réelles (interpolation monotone). */
function smooth(p: [number, number][]) {
  const n = p.length;
  if (n < 3) return p.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  const s = p.slice(1).map(([a, b], i) => (b - p[i][1]) / (a - p[i][0] || 1));
  const m = p.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
  return p.map(([a, b], i) => {
    if (!i) return `M${a.toFixed(1)},${b.toFixed(1)}`;
    const [a0, b0] = p[i - 1];
    const h = (a - a0) / 3;
    return `C${(a0 + h).toFixed(1)},${(b0 + m[i - 1] * h).toFixed(1)} ${(a - h).toFixed(1)},${(b - m[i] * h).toFixed(1)} ${a.toFixed(1)},${b.toFixed(1)}`;
  }).join(" ");
}

export type Series = { name: string; color: string; values: number[] };

/** Courbes ou colonnes empilées dans le temps, avec lecture au survol, au doigt et au clavier. */
export function TimeChart({ keys, group, series, type = "line", format = fmt, height = 250, label }: { keys: string[]; group: string; series: Series[]; type?: "line" | "bars"; format?: (n: number) => string; height?: number; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = keys.length;
  const stacked = type === "bars";
  const max = Math.max(0, ...keys.map((_, i) => (stacked ? series.reduce((s, x) => s + (x.values[i] || 0), 0) : Math.max(...series.map((x) => x.values[i] || 0)))));
  const yt = ticks(max);
  const top = yt[yt.length - 1];
  const left = 12 + Math.max(...yt.map((t) => compact(t).length)) * 7;
  const right = 12;
  const pt = 12;
  const ph = height - pt - 28;
  const slot = (w - left - right) / Math.max(1, n);
  const x = (i: number) => (stacked ? left + slot * (i + 0.5) : n === 1 ? (left + w - right) / 2 : left + ((w - left - right) * i) / (n - 1));
  const y = (v: number) => pt + ph - (v / top) * ph;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((w - left) / 64))));
  const bw = Math.min(24, Math.max(2, slot * 0.62));

  const locate = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const i = stacked ? Math.floor((px - left) / slot) : Math.round(((px - left) / (w - left - right)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i || 0)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setHover((h) => Math.min(n - 1, Math.max(0, (h ?? (e.key === "ArrowRight" ? -1 : n)) + (e.key === "ArrowRight" ? 1 : -1))));
  };

  return (
    <div className="dk-chart" ref={box}>
      {series.length > 1 && (
        <ul className="dk-legend">
          {series.map((s) => (
            <li key={s.name}>
              <i style={{ background: s.color }} aria-hidden="true" /> {s.name}
            </li>
          ))}
        </ul>
      )}
      <div style={{ position: "relative" }}>
        <svg width={w} height={height} role="img" aria-label={label} tabIndex={0} onPointerMove={locate} onPointerDown={locate} onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)} onKeyDown={onKey}>
          {yt.map((t) => (
            <g key={t}>
              <line x1={left} x2={w - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#CFC6DB" : "#EEE9F4"} />
              <text x={left - 8} y={y(t) + 4} textAnchor="end" className="dk-tick">
                {compact(t)}
              </text>
            </g>
          ))}
          {keys.map((k, i) =>
            i % every === 0 ? (
              <text key={k} x={x(i)} y={height - 8} textAnchor={stacked || n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="dk-tick">
                {bucketLabel(k, group)}
              </text>
            ) : null
          )}
          {hover !== null && (stacked ? <rect x={left + slot * hover} y={pt} width={slot} height={ph} fill="#F5F1FA" /> : <line x1={x(hover)} x2={x(hover)} y1={pt} y2={pt + ph} stroke="#BDB1CC" />)}
          {stacked
            ? keys.map((k, i) => {
                let acc = 0;
                const live = series.filter((s) => (s.values[i] || 0) > 0);
                return live.map((s, j) => {
                  const v = s.values[i];
                  const y0 = y(acc);
                  acc += v;
                  const y1 = y(acc);
                  const gap = j > 0 ? 2 : 0;
                  const h = Math.max(1, y0 - y1 - gap);
                  const r = j === live.length - 1 ? Math.min(4, bw / 2, h) : 0;
                  const x0 = x(i) - bw / 2;
                  return <path key={`${k}-${s.name}`} fill={s.color} d={`M${x0},${y0 - gap} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z`} />;
                });
              })
            : series.map((s, si) => {
                const line = smooth(s.values.map((v, i) => [x(i), y(v)]));
                return (
                  <g key={s.name}>
                    {si === 0 && n > 1 && (
                      <>
                        <defs>
                          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0" stopColor={s.color} stopOpacity="0.18" />
                            <stop offset="1" stopColor={s.color} stopOpacity="0.01" />
                          </linearGradient>
                        </defs>
                        <path d={`${line} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${gid})`} />
                      </>
                    )}
                    <path d={line} fill="none" stroke={s.color} strokeWidth={s === series[0] ? 3 : 2} strokeDasharray={s === series[0] ? undefined : "2 6"} strokeLinejoin="round" strokeLinecap="round" />
                    {(hover !== null || n === 1) && <circle cx={x(hover ?? 0)} cy={y(s.values[hover ?? 0] || 0)} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />}
                  </g>
                );
              })}
        </svg>
        {hover !== null && (
          <div className="dk-tip" role="status" style={x(hover) > w / 2 ? { right: w - x(hover) + 12 } : { left: x(hover) + 12 }}>
            <span>{bucketLabel(keys[hover], group, true)}</span>
            {series.map((s) => (
              <p key={s.name}>
                <i style={{ background: s.color }} aria-hidden="true" />
                <strong>{format(s.values[hover] || 0)}</strong> {s.name}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Spark({ values, color = C.violet }: { values: number[]; color?: string }) {
  const gid = useId();
  if (values.length < 2 || values.every((v) => !v)) return null;
  const max = Math.max(...values, 1);
  const line = smooth(values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - (v / max) * 24]));
  return (
    <svg className="dk-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,30 L0,30 Z`} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

const named = (items: Slice[], labels?: Record<string, string>) => items.filter((i) => i.value > 0).map((i) => ({ ...i, name: labels?.[i.key] || i.key || "Non précisé" }));

/** Anneau pour une répartition courte (5 parts au plus, le reste regroupé). */
export function Donut({ items, labels, colors, total, format = fmt }: { items: Slice[]; labels?: Record<string, string>; colors?: Record<string, string>; total: string; format?: (n: number) => string }) {
  const [on, setOn] = useState<string | null>(null);
  const all = named(items, labels);
  if (!all.length) return <Empty />;
  const shown = all.length > 5 ? [...all.slice(0, 4), { key: "__autres", name: "Autres", value: all.slice(4).reduce((s, i) => s + i.value, 0) }] : all;
  const sum = shown.reduce((s, i) => s + i.value, 0);
  const R = 54;
  const L = 2 * Math.PI * R;
  let acc = 0;
  const cur = shown.find((i) => i.key === on);
  const color = (k: string, i: number) => (k === "__autres" ? REST : colors?.[k] || ORDER[i]);
  return (
    <div className="dk-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={`${total} : ${shown.map((i) => `${i.name} ${format(i.value)}`).join(", ")}`}>
        {shown.map((it, i) => {
          const len = (it.value / sum) * L;
          const gap = shown.length > 1 ? 2 : 0;
          const el = <circle key={it.key} cx="70" cy="70" r={R} fill="none" stroke={color(it.key, i)} strokeWidth={on === it.key ? 20 : 16} strokeDasharray={`${Math.max(1, len - gap)} ${L}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" onPointerEnter={() => setOn(it.key)} onPointerLeave={() => setOn(null)} />;
          acc += len;
          return el;
        })}
        <text x="70" y="70" textAnchor="middle" className="dk-donut-n">
          {compact(cur ? cur.value : sum)}
        </text>
        <text x="70" y="87" textAnchor="middle" className="dk-tick">
          {cur ? `${Math.round((cur.value / sum) * 100)} %` : total}
        </text>
      </svg>
      <ul>
        {shown.map((it, i) => (
          <li key={it.key} onPointerEnter={() => setOn(it.key)} onPointerLeave={() => setOn(null)}>
            <i style={{ background: color(it.key, i) }} aria-hidden="true" />
            <span>{it.name}</span>
            <strong>{format(it.value)}</strong>
            <em>{Math.round((it.value / sum) * 100)} %</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Classement horizontal. */
export function Bars({ items, labels, format = fmt, color = C.violet, href }: { items: Slice[]; labels?: Record<string, string>; format?: (n: number) => string; color?: string; href?: (key: string) => string | undefined }) {
  const all = named(items, labels);
  if (!all.length) return <Empty />;
  const max = Math.max(...all.map((i) => i.value));
  return (
    <ul className="dk-bars">
      {all.map((i) => {
        const to = href?.(i.key);
        return (
          <li key={i.key}>
            <div>
              {to ? (
                <a href={to} title={i.name}>
                  {i.name}
                </a>
              ) : (
                <span title={i.name}>{i.name}</span>
              )}
              <strong>{format(i.value)}</strong>
            </div>
            <span className="dk-bar">
              <i style={{ width: `${Math.max(2, (i.value / max) * 100)}%`, background: color }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
/** Affluence par jour de semaine et par tranche de 2 heures. Clés « jour-heure ». */
export function Heat({ items }: { items: Slice[] }) {
  const grid = Array.from({ length: 7 }, () => Array(12).fill(0) as number[]);
  for (const i of items) {
    const [a, b] = i.key.split("-").map(Number);
    if (grid[a]) grid[a][Math.floor(b / 2)] += i.value;
  }
  const max = Math.max(...grid.flat());
  if (!max) return <Empty />;
  return (
    <div className="dk-heat" role="table" aria-label="Affluence par jour et par heure">
      {grid.map((row, a) => (
        <div key={DAYS[a]} role="row">
          <span role="rowheader">{DAYS[a]}</span>
          {row.map((v, b) => (
            <i key={b} role="cell" title={`${DAYS[a]} ${b * 2} h – ${b * 2 + 2} h : ${v} visite${v > 1 ? "s" : ""}`} aria-label={String(v)} style={{ background: v ? `rgba(75, 38, 122, ${0.14 + 0.86 * (v / max)})` : "#F3EFF8" }} />
          ))}
        </div>
      ))}
      <div aria-hidden="true">
        <span />
        {Array.from({ length: 12 }, (_, b) => (
          <small key={b}>{b % 3 === 0 ? `${b * 2} h` : ""}</small>
        ))}
      </div>
    </div>
  );
}

/** Étapes successives : largeur proportionnelle à la première. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(...steps.map((s) => s.value), 0);
  if (!max) return <Empty />;
  return (
    <ol className="dk-funnel">
      {steps.map((s) => (
        <li key={s.label}>
          <div style={{ width: `${s.value ? Math.max(3, (s.value / max) * 100) : 0}%` }} />
          <span>{s.label}</span>
          <strong>{fmt(s.value)}</strong>
        </li>
      ))}
    </ol>
  );
}

export function Empty({ children }: { children?: ReactNode }) {
  return <p className="dk-empty">{children || "Pas encore de données sur cette période."}</p>;
}
