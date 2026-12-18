"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import MonthCalendar, { type DayStatus } from "../../MonthCalendar";
import { apiError, beninToday, frDate, myVenueApi } from "@/lib/marketplace";

type Notify = (ok: boolean, text: string) => void;

/**
 * Agenda d'une salle (indépendant des autres salles) : dates libres, bloquées
 * ou à confirmer, notes internes, demandes en cours signalées par un point.
 * Une demande en attente ne bloque jamais la date automatiquement.
 */
export default function AgendaTab({
  spaces,
  notify,
  spaceId,
  setSpaceId,
  compact,
  onOpenRequest,
}: {
  spaces: any[];
  notify: Notify;
  spaceId: number | null;
  setSpaceId?: (id: number) => void;
  compact?: boolean;
  onOpenRequest?: (id: number) => void;
}) {
  const usable = spaces.filter((s) => s.publish_status !== "archived");
  const current = usable.find((s) => s.id === spaceId) || usable[0];
  const [rows, setRows] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const r = await myVenueApi.availability({ space_id: current.id, from: beninToday(), to: beninToday(400) });
      setRows(r.data.data || []);
      setRequests(r.data.requests || []);
    } catch (e) {
      notify(false, apiError(e));
    } finally {
      setLoading(false);
    }
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSelected([]);
    load();
  }, [load]);

  const statuses = useMemo(() => Object.fromEntries(rows.map((r) => [String(r.date).slice(0, 10), r.status as DayStatus])), [rows]);
  const notes = useMemo(() => Object.fromEntries(rows.filter((r) => r.note).map((r) => [String(r.date).slice(0, 10), r.note as string])), [rows]);
  const marks = useMemo(() => Object.fromEntries(requests.map((r) => [r.event_date, true])), [requests]);

  if (!current) {
    return (
      <div className="nv-empty">
        <p>Ajoutez d’abord une salle pour gérer son agenda.</p>
      </div>
    );
  }

  const toggle = (d: string) => setSelected((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));

  const apply = async (status: DayStatus | null) => {
    if (!selected.length) return;
    if (status === "blocked") {
      const withReq = selected.filter((d) => marks[d]);
      if (withReq.length && !window.confirm(`Des demandes existent pour ${withReq.map((d) => frDate(d)).join(", ")}. Bloquer quand même ces dates ?`)) return;
    }
    setBusy(true);
    try {
      const r = await myVenueApi.setAvailability({ space_id: current.id, dates: selected, status, note: note.trim() || null });
      notify(true, r.data?.message || "Agenda mis à jour");
      setSelected([]);
      setNote("");
      await load();
    } catch (e) {
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const selNotes = selected.filter((d) => notes[d]);
  const selRequests = requests.filter((r) => selected.includes(r.event_date));

  return (
    <div>
      {!compact && <h2>Agenda</h2>}
      {usable.length > 1 && setSpaceId && (
        <div className="nv-tabs" role="tablist" aria-label="Salle">
          {usable.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === current.id} className={s.id === current.id ? "is-active" : ""} onClick={() => setSpaceId(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <p className="nv-hint">
        Agenda propre à <strong>{current.name}</strong> : bloquer une date ici ne bloque pas les autres salles. Sélectionnez une ou plusieurs dates, puis choisissez leur état. Une date non renseignée est affichée « Disponibilité à confirmer » aux clients. Un point signale une demande en cours.
      </p>
      <div className="nv-grid nv-grid-2" style={{ alignItems: "start" }}>
        <div className="nv-block" aria-busy={loading}>
          <MonthCalendar statuses={statuses} multi={selected} onSelect={toggle} allowBlocked marks={marks} />
        </div>
        <div className="nv-block">
          <h3 style={{ marginTop: 0 }}>{selected.length ? `${selected.length} date(s) sélectionnée(s)` : "Aucune date sélectionnée"}</h3>
          {selected.length > 0 && <p className="nv-muted" style={{ fontSize: 14 }}>{selected.map((d) => frDate(d, { day: "numeric", month: "short" })).join(" · ")}</p>}
          <label className="nv-label" htmlFor="ag-note">
            Note interne (facultative, jamais visible par le client)
          </label>
          <input id="ag-note" className="nv-input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Mariage Dossou — acompte reçu" />
          <div className="nv-flex" style={{ flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" disabled={!selected.length || busy} onClick={() => apply("free")}>
              Déclarer libre
            </button>
            <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={!selected.length || busy} onClick={() => apply("tentative")}>
              À confirmer
            </button>
            <button type="button" className="nv-btn nv-btn-danger nv-btn-sm" disabled={!selected.length || busy} onClick={() => apply("blocked")}>
              Bloquer
            </button>
            <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={!selected.length || busy} onClick={() => apply(null)}>
              Effacer l’état
            </button>
            {selected.length > 0 && (
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setSelected([])}>
                Désélectionner
              </button>
            )}
          </div>
          {selNotes.length > 0 && (
            <ul className="nv-list" style={{ marginTop: 12 }}>
              {selNotes.map((d) => (
                <li key={d}>
                  <strong>{frDate(d, { day: "numeric", month: "short" })} :</strong> {notes[d]}
                </li>
              ))}
            </ul>
          )}
          {selRequests.length > 0 && (
            <div className="nv-alert nv-alert-warn" style={{ marginTop: 12 }}>
              Demandes sur ces dates :
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {selRequests.map((r) => (
                  <li key={r.id}>
                    {onOpenRequest ? (
                      <button type="button" className="nv-link" onClick={() => onOpenRequest(r.id)}>
                        {r.reference}
                      </button>
                    ) : (
                      r.reference
                    )}{" "}
                    — {r.client_name} ({r.status_label})
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!compact && requests.length > 0 && (
            <>
              <h3>Demandes à venir</h3>
              <ul className="nv-list">
                {requests.slice(0, 8).map((r) => (
                  <li key={r.id}>
                    {frDate(r.event_date)} —{" "}
                    {onOpenRequest ? (
                      <button type="button" className="nv-link" onClick={() => onOpenRequest(r.id)}>
                        {r.reference}
                      </button>
                    ) : (
                      r.reference
                    )}{" "}
                    <span className="nv-muted">({r.status_label})</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
