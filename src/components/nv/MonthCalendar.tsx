"use client";

import { useMemo, useState } from "react";
import { beninToday } from "@/lib/marketplace";

export type DayStatus = "free" | "blocked" | "tentative";
const DOW = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const LABEL: Record<string, string> = {
  free: "Date déclarée libre — à confirmer",
  blocked: "Indisponible",
  tentative: "À confirmer",
  unknown: "Disponibilité à confirmer",
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Calendrier mensuel. En lecture publique, une date non renseignée reste
 * « Disponibilité à confirmer » (jamais un badge vert « Disponible »).
 */
export default function MonthCalendar({
  statuses,
  selected,
  onSelect,
  allowBlocked = false,
  marks,
  multi,
}: {
  statuses: Record<string, DayStatus>;
  selected?: string | null;
  onSelect?: (date: string) => void;
  allowBlocked?: boolean;
  marks?: Record<string, boolean>;
  /** Sélection multiple (agenda du gestionnaire). */
  multi?: string[];
}) {
  const today = beninToday();
  const [cursor, setCursor] = useState(() => {
    const base = selected || today;
    return { y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) };
  });

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.y, cursor.m - 1, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(cursor.y, cursor.m, 0)).getUTCDate();
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= days; d++) out.push(`${cursor.y}-${pad(cursor.m)}-${pad(d)}`);
    return out;
  }, [cursor]);

  const monthLabel = new Date(Date.UTC(cursor.y, cursor.m - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  const move = (delta: number) =>
    setCursor((c) => {
      const m = c.m + delta;
      return m < 1 ? { y: c.y - 1, m: 12 } : m > 12 ? { y: c.y + 1, m: 1 } : { y: c.y, m };
    });
  const isCurrentMonth = cursor.y === Number(today.slice(0, 4)) && cursor.m === Number(today.slice(5, 7));

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 8 }}>
        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => move(-1)} disabled={isCurrentMonth} aria-label="Mois précédent">
          ‹ Précédent
        </button>
        <strong style={{ textTransform: "capitalize" }}>{monthLabel}</strong>
        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => move(1)} aria-label="Mois suivant">
          Suivant ›
        </button>
      </div>
      <div className="nv-cal" role="grid">
        {DOW.map((d) => (
          <div key={d} className="nv-cal-head" role="columnheader">
            {d}
          </div>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <div key={`e${i}`} className="nv-cal-day is-empty" />;
          const st = statuses[iso];
          const past = iso < today;
          const disabled = past || (!allowBlocked && st === "blocked") || !onSelect;
          const isSel = selected === iso || Boolean(multi?.includes(iso));
          const cls = ["nv-cal-day", past && "is-past", st && `is-${st}`, isSel && "is-selected"].filter(Boolean).join(" ");
          return (
            <button
              key={iso}
              type="button"
              className={cls}
              disabled={disabled}
              onClick={() => onSelect && onSelect(iso)}
              aria-pressed={isSel}
              aria-label={`${Number(iso.slice(8))} — ${LABEL[st || "unknown"]}`}
              title={LABEL[st || "unknown"]}
            >
              {Number(iso.slice(8))}
              {marks?.[iso] && <span className="dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="nv-legend">
        <span className="l-free">Déclarée libre (à confirmer)</span>
        <span className="l-tentative">À confirmer</span>
        <span className="l-blocked">Indisponible</span>
        <span className="l-unknown">Non renseignée : disponibilité à confirmer</span>
      </div>
    </div>
  );
}

export { LABEL as DAY_LABELS };
