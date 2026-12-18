"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

export function F({ label, error, hint, children, id }: { label: string; error?: string; hint?: string; children: ReactNode; id?: string }) {
  return (
    <div className={`nv-field${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <small>{hint}</small>}
      {error && <span className="nv-error">{error}</span>}
    </div>
  );
}

/** Liste de textes (équipements, points forts, exclusions…). */
export function TagList({ value, onChange, placeholder, suggestions, id }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[]; id?: string }) {
  const [txt, setTxt] = useState("");
  const add = (v: string) => {
    const t = v.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setTxt("");
  };
  return (
    <div>
      <div className="nv-flex" style={{ gap: 6, marginBottom: value.length ? 8 : 0 }}>
        {value.map((v) => (
          <span key={v} className="nv-badge">
            {v}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Retirer ${v}`} style={{ border: 0, background: "none", cursor: "pointer", fontWeight: 800, color: "inherit" }}>
              ×
            </button>
          </span>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          id={id}
          className="nv-input"
          value={txt}
          placeholder={placeholder || "Ajouter puis Entrée"}
          list={suggestions ? `${id}-sugg` : undefined}
          onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(txt);
            }
          }}
        />
        <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => add(txt)}>
          Ajouter
        </button>
      </div>
      {suggestions && (
        <datalist id={`${id}-sugg`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}

/** Lignes avec libellé + prix + mode (suppléments, services, inclusions…). */
export function RowsEditor<T extends Record<string, any>>({
  rows,
  onChange,
  columns,
  empty,
  addLabel,
}: {
  rows: T[];
  onChange: (rows: T[]) => void;
  columns: { key: string; label: string; type?: "text" | "number" | "select"; options?: [string, string][]; width?: string }[];
  empty: T;
  addLabel: string;
}) {
  return (
    <div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap", alignItems: "flex-end" }}>
          {columns.map((c) => (
            <label key={c.key} style={{ flex: c.width ? `0 1 ${c.width}` : "1 1 160px", fontSize: 12, minWidth: 0 }}>
              <span className="nv-muted">{c.label}</span>
              {c.type === "select" ? (
                <select className="nv-select" value={r[c.key] ?? ""} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))}>
                  {c.options!.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="nv-input"
                  type={c.type === "number" ? "number" : "text"}
                  min={c.type === "number" ? 0 : undefined}
                  value={r[c.key] ?? ""}
                  onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: c.type === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value } : x)))}
                />
              )}
            </label>
          ))}
          <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Retirer la ligne">
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => onChange([...rows, { ...empty }])}>
        + {addLabel}
      </button>
    </div>
  );
}

/** Enregistrement automatique (brouillon) après une pause de saisie. */
export function useAutosave(value: any, save: (v: any) => Promise<void>, enabled: boolean, delay = 1500) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const first = useRef(true);
  const saveRef = useRef(save);
  saveRef.current = save;
  const json = JSON.stringify(value);
  useEffect(() => {
    if (!enabled) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(async () => {
      setState("saving");
      try {
        await saveRef.current(JSON.parse(json));
        setState("saved");
      } catch {
        setState("error");
      }
    }, delay);
    return () => clearTimeout(t);
  }, [json, enabled, delay]);
  const label = state === "saving" ? "Enregistrement…" : state === "saved" ? "Brouillon enregistré" : state === "error" ? "Échec de l’enregistrement automatique" : "";
  return { state, label };
}

export function Toast({ msg, onClose }: { msg: { ok: boolean; text: string } | null; onClose: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [msg, onClose]);
  if (!msg) return null;
  return (
    <div role="status" aria-live="polite" className={`nv-alert ${msg.ok ? "nv-alert-success" : "nv-alert-error"}`} style={{ position: "fixed", top: 84, right: 16, zIndex: 1090, maxWidth: 420, boxShadow: "0 10px 30px rgba(0,0,0,.15)" }}>
      {msg.text}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="nv-modal-backdrop nv-scope" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`nv-modal${wide ? " nv-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="nv-modal-close" onClick={onClose} aria-label="Fermer">
          ×
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
