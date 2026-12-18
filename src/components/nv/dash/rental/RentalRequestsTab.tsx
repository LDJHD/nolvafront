"use client";

import { useCallback, useEffect, useState } from "react";
import { apiError, fcfa, fieldErrors, frDate, myAgencyApi, whatsappLink } from "@/lib/marketplace";
import { F, Modal } from "../fields";

type Notify = (ok: boolean, text: string) => void;

/** Identifiant du compte connecté (pour « M’assigner ce dossier »). */
function myUserId(): number | null {
  try {
    return JSON.parse(localStorage.getItem("nolva_user") || "null")?.id ?? null;
  } catch {
    return null;
  }
}

export const RENTAL_STATUS_CLASS: Record<string, string> = {
  new: "nv-badge-gold",
  to_process: "nv-badge-warn",
  quote_sent: "nv-badge-violet",
  negotiating: "nv-badge-warn",
  accepted: "nv-badge-violet",
  confirmed: "nv-badge-success",
  in_progress: "nv-badge-success",
  completed: "nv-badge-muted",
  refused: "nv-badge-danger",
  cancelled: "nv-badge-muted",
};

const STATUS_FILTERS: [string, string][] = [
  ["open", "En cours (à traiter)"],
  ["", "Tous les dossiers"],
  ["new", "Nouvelles demandes"],
  ["to_process", "À traiter"],
  ["quote_sent", "Devis envoyé"],
  ["negotiating", "À négocier"],
  ["accepted", "Accepté"],
  ["confirmed", "Location confirmée"],
  ["in_progress", "En cours"],
  ["completed", "Terminée"],
  ["refused", "Refusée"],
  ["cancelled", "Annulée"],
];

export default function RentalRequestsTab({ notify, openId, setOpenId, onChanged }: { notify: Notify; openId: number | null; setOpenId: (id: number | null) => void; onChanged: () => void }) {
  const [filters, setFilters] = useState({ status: "open", sort: "urgency", search: "" });
  const [term, setTerm] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);

  const load = useCallback(async () => {
    try {
      const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const r = await myAgencyApi.requests(clean);
      setRows(r.data.data || []);
    } catch (e) {
      notify(false, apiError(e));
      setRows([]);
    }
  }, [filters, notify]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === term ? f : { ...f, search: term })), 350);
    return () => clearTimeout(t);
  }, [term]);

  return (
    <div>
      <h2>Demandes & devis</h2>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="rr-q">
          Rechercher
        </label>
        <input id="rr-q" className="nv-input" placeholder="Référence ou nom du client" value={term} onChange={(e) => setTerm(e.target.value)} />
        <label className="nv-sr-only" htmlFor="rr-st">
          État
        </label>
        <select id="rr-st" className="nv-select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          {STATUS_FILTERS.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="rr-sort">
          Tri
        </label>
        <select id="rr-sort" className="nv-select" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })}>
          <option value="urgency">Par urgence</option>
          <option value="">Plus récentes</option>
          <option value="event">Par date de début</option>
        </select>
      </div>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !rows.length ? (
        <div className="nv-empty">
          <p>Aucune demande ne correspond.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Client</th>
                <th>Période</th>
                <th>Articles</th>
                <th>Estimation / devis</th>
                <th>État</th>
                <th>Reçue le</th>
                <th>Responsable</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={!r.is_read ? "is-unread" : ""}>
                  <td data-label="Référence">
                    <strong>{r.reference}</strong>
                    {!r.is_read && <div><span className="nv-badge nv-badge-gold">Non lue</span></div>}
                  </td>
                  <td data-label="Client">{r.client_name}</td>
                  <td data-label="Période">
                    {frDate(r.start_date, { day: "numeric", month: "short" })} → {frDate(r.end_date, { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td data-label="Articles">{r.items_count || <span className="nv-muted">Besoin décrit</span>}</td>
                  <td data-label="Montant">
                    {r.quote_total != null ? (
                      <>Devis : {fcfa(r.quote_total)}</>
                    ) : r.estimate_total ? (
                      <>
                        Estimation : {fcfa(r.estimate_total)}
                        {r.has_unknown_prices && <div className="nv-muted" style={{ fontSize: 12 }}>+ éléments sur devis</div>}
                      </>
                    ) : (
                      <span className="nv-muted">Sur devis</span>
                    )}
                  </td>
                  <td data-label="État">
                    <span className={`nv-badge ${RENTAL_STATUS_CLASS[r.status] || "nv-badge-muted"}`}>{r.status_label}</span>
                  </td>
                  <td data-label="Reçue le">{frDate(r.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td data-label="Responsable">{r.assigned_name || <span className="nv-muted">Non assigné</span>}</td>
                  <td data-label="">
                    <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => setOpenId(r.id)}>
                      Ouvrir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {openId && (
        <RentalRequestDetail
          id={openId}
          notify={notify}
          onClose={() => setOpenId(null)}
          onChanged={() => {
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function lineLabel(l: any) {
  return `${l.name}${l.variant?.label ? ` — ${l.variant.label}` : ""}`;
}

function RentalRequestDetail({ id, notify, onClose, onChanged }: { id: number; notify: Notify; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<any | null>(null);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [shortages, setShortages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<any>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [logistics, setLogistics] = useState("");
  const [amount, setAmount] = useState("");

  const load = useCallback(() => {
    myAgencyApi
      .request(id)
      .then((r) => {
        setData(r.data);
        setLogistics(r.data.request.logistics_status || "preparation");
      })
      .catch((e) => setErr(apiError(e)));
  }, [id]);
  useEffect(load, [load]);

  const req = data?.request;

  const startQuote = () => {
    const last = data.quotes?.[0];
    const base = last
      ? last.lines.map((l: any) => ({ ...l }))
      : (req.lines || []).flatMap((l: any) => {
          const rows: any[] = [{ label: lineLabel(l), qty: l.qty, unit_price: l.unit_price ?? "", days: l.days || 1 }];
          for (const s of l.services || []) if (s.mode !== "included") rows.push({ label: `${s.label} (${l.name})`, qty: 1, unit_price: s.price ?? "", days: 1 });
          return rows;
        });
    setQuote({
      lines: base.length ? base : [{ label: "", qty: 1, unit_price: "", days: 1 }],
      transport_fee: last?.transport_fee ?? "",
      setup_fee: last?.setup_fee ?? "",
      deposit_amount: last?.deposit_amount ?? ((req.lines || []).reduce((s: number, l: any) => s + (Number(l.deposit_amount) || 0) * (l.qty || 1), 0) || ""),
      valid_until: "",
      conditions: last?.conditions || "",
    });
    setMode("quote");
    setErrors({});
  };

  const quoteTotal = quote
    ? quote.lines.reduce((s: number, l: any) => s + (Number(l.qty) || 0) * (Number(l.unit_price) || 0) * Math.max(1, Number(l.days) || 1), 0) + (Number(quote.transport_fee) || 0) + (Number(quote.setup_fee) || 0)
    : 0;

  const sendQuote = async () => {
    setBusy(true);
    setErrors({});
    try {
      const r = await myAgencyApi.createQuote(id, {
        lines: quote.lines.filter((l: any) => l.label && l.unit_price !== "").map((l: any) => ({ label: l.label, qty: Number(l.qty), unit_price: Number(l.unit_price), days: Number(l.days) || 1 })),
        transport_fee: quote.transport_fee === "" ? null : Number(quote.transport_fee),
        setup_fee: quote.setup_fee === "" ? null : Number(quote.setup_fee),
        deposit_amount: quote.deposit_amount === "" ? null : Number(quote.deposit_amount),
        valid_until: quote.valid_until || null,
        conditions: quote.conditions || null,
      });
      notify(true, r.data.message);
      setMode(null);
      setQuote(null);
      load();
      onChanged();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const act = async (action: string, extra: any = {}) => {
    setBusy(true);
    setShortages([]);
    try {
      const r = await myAgencyApi.requestAction(id, { action, message: message.trim() || undefined, ...extra });
      notify(true, r.data.message);
      setMode(null);
      setMessage("");
      load();
      onChanged();
    } catch (e: any) {
      if (e?.response?.status === 409 && Array.isArray(e.response.data?.shortages)) {
        setShortages(e.response.data.shortages);
        setMode(null);
      }
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const open = req && ["new", "to_process", "quote_sent", "negotiating", "accepted"].includes(req.status);

  return (
    <Modal title={req ? `Dossier ${req.reference}` : "Dossier"} onClose={onClose} wide>
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      {!data ? (
        !err && <p className="nv-muted">Chargement…</p>
      ) : (
        <div>
          <div className="nv-between" style={{ flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <span>
              <span className={`nv-badge ${RENTAL_STATUS_CLASS[req.status]}`}>{req.status_label}</span>{" "}
              {req.logistics_label && <span className="nv-badge nv-badge-muted">Logistique : {req.logistics_label}</span>}
            </span>
            <span className="nv-muted" style={{ fontSize: 14 }}>
              Reçue le {frDate(req.created_at, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div className="nv-flex" style={{ flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12, fontSize: 14 }}>
            <span>
              Responsable assigné : <strong>{req.assigned_name || "Non assigné"}</strong>
            </span>
            {req.assigned_user_id !== myUserId() && (
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={busy} onClick={() => act("assign")}>
                M’assigner ce dossier
              </button>
            )}
          </div>

          <div className="nv-grid nv-grid-2" style={{ alignItems: "start" }}>
            <div className="nv-kv">
              <div>
                <span>Période</span>
                <strong>
                  du {frDate(req.start_date)} au {frDate(req.end_date)}
                </strong>
              </div>
              <div>
                <span>Adresse de livraison</span>
                <strong>{req.delivery_address || "Retrait / à préciser"}</strong>
              </div>
              <div>
                <span>Estimation affichée au client</span>
                <strong>
                  {req.estimate_total ? fcfa(req.estimate_total) : "—"}
                  {req.has_unknown_prices ? " + éléments sur devis" : ""}
                </strong>
              </div>
            </div>
            <div className="nv-block" style={{ margin: 0 }}>
              <h3 style={{ marginTop: 0 }}>Client</h3>
              <p style={{ margin: "0 0 4px" }}>
                <strong>{req.client_name}</strong>
              </p>
              <p style={{ margin: "0 0 4px" }}>
                <a className="nv-link" href={`tel:${req.client_phone}`}>
                  {req.client_phone}
                </a>
              </p>
              {req.client_email && (
                <p style={{ margin: "0 0 8px" }}>
                  <a className="nv-link" href={`mailto:${req.client_email}`}>
                    {req.client_email}
                  </a>
                </p>
              )}
              <a className="nv-btn nv-btn-whatsapp nv-btn-sm" href={whatsappLink(req.client_phone, `Bonjour ${req.client_name}, concernant votre demande de location ${req.reference} sur NOLVA…`)} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </div>
          </div>

          <div className="nv-block">
            <h3 style={{ marginTop: 0 }}>Panier demandé</h3>
            {!req.lines.length ? (
              <p className="nv-muted">Aucun article : le client a décrit son besoin ci-dessous.</p>
            ) : (
              <ul className="nv-list">
                {req.lines.map((l: any, i: number) => (
                  <li key={i}>
                    <strong>
                      {l.qty} × {lineLabel(l)}
                    </strong>{" "}
                    {l.type === "pack" && <span className="nv-badge nv-badge-violet">Pack</span>} — {l.unit_price != null ? `${fcfa(l.unit_price)}${l.type === "product" && l.pricing_mode === "unit_day" ? ` × ${l.days} j` : ""}` : "sur devis"}
                    {l.line_total != null && <span className="nv-muted"> = {fcfa(l.line_total)}</span>}
                    {l.services?.length > 0 && <div className="nv-muted" style={{ fontSize: 13 }}>Options : {l.services.map((s: any) => s.label).join(", ")}</div>}
                    {l.composition?.length > 0 && <div className="nv-muted" style={{ fontSize: 13 }}>Contient : {l.composition.map((c: any) => `${c.qty} × ${c.label}`).join(", ")}</div>}
                  </li>
                ))}
              </ul>
            )}
            {req.comment && (
              <>
                <h4>Commentaire du client</h4>
                <p className="nv-pre">{req.comment}</p>
              </>
            )}
          </div>

          {data.quotes?.length > 0 && (
            <div className="nv-block">
              <h3 style={{ marginTop: 0 }}>Devis (versions)</h3>
              <ul className="nv-list">
                {data.quotes.map((q: any) => (
                  <li key={q.id}>
                    <strong>v{q.version}</strong> — {fcfa(q.total)}
                    {q.deposit_amount ? ` · caution ${fcfa(q.deposit_amount)} (non incluse)` : ""}
                    {q.valid_until ? ` · valable jusqu’au ${frDate(q.valid_until)}` : ""} ·{" "}
                    <span className="nv-muted">{{ sent: "En attente du client", accepted: "Accepté", refused: "Refusé", superseded: "Remplacé", expired: "Expiré", change_requested: "Modification demandée" }[q.status as string] || q.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="nv-block">
            <h3 style={{ marginTop: 0 }}>Historique</h3>
            <ol className="nv-timeline">
              {(req.history || []).map((h: any, i: number) => (
                <li key={i}>
                  <time>{frDate(h.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                  <strong>{h.label}</strong> {h.actor === "client" ? "· client" : "· agence"}
                  {h.note && <div className="nv-muted">{h.note}</div>}
                </li>
              ))}
            </ol>
            {data.notifications?.length > 0 && (
              <p className="nv-hint">
                Notifications : {data.notifications.filter((n: any) => n.status === "sent").length} envoyée(s){data.notifications.some((n: any) => n.status === "failed") ? `, ${data.notifications.filter((n: any) => n.status === "failed").length} en échec` : ""}.
              </p>
            )}
          </div>

          <div className="nv-block">
            <h3 style={{ marginTop: 0 }}>Notes internes</h3>
            {req.internal_notes?.length ? (
              <ul className="nv-list">
                {req.internal_notes.map((n: any, i: number) => (
                  <li key={i}>
                    <span className="nv-muted" style={{ fontSize: 12 }}>{frDate(n.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} — </span>
                    {n.note}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nv-muted">Aucune note.</p>
            )}
            {mode !== "note" && (
              <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => { setMode("note"); setMessage(""); }}>
                + Ajouter une note interne
              </button>
            )}
            {["confirmed", "in_progress", "completed"].includes(req.status) && (
              <div className="nv-flex" style={{ gap: 6, marginTop: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
                <F label={`Montant encaissé (FCFA)${req.amount_collected != null ? ` — actuel : ${fcfa(req.amount_collected)}` : ""}`} id="rr-coll">
                  <input id="rr-coll" type="number" min={0} className="nv-input" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </F>
                <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" style={{ marginBottom: 12 }} disabled={amount === "" || busy} onClick={() => act("collected", { amount: Number(amount) })}>
                  Enregistrer
                </button>
              </div>
            )}
          </div>

          {shortages.length > 0 && (
            <div className="nv-alert nv-alert-error" role="alert">
              <strong>Stock insuffisant sur la période — confirmation impossible :</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {shortages.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p style={{ margin: "6px 0 0" }}>Proposez un nouveau devis avec des quantités disponibles ou une autre période.</p>
            </div>
          )}

          {mode === "quote" && quote && (
            <div className="nv-block" style={{ borderColor: "var(--nv-gold)" }}>
              <h3 style={{ marginTop: 0 }}>Devis v{(data.quotes?.[0]?.version || 0) + 1}</h3>
              {errors.lines && <p className="nv-error">{errors.lines}</p>}
              {quote.lines.map((l: any, i: number) => (
                <div key={i} className="nv-flex" style={{ gap: 6, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 6 }}>
                  <label style={{ flex: "1 1 220px", fontSize: 12 }}>
                    <span className="nv-muted">Désignation</span>
                    <input className="nv-input" value={l.label} onChange={(e) => setQuote({ ...quote, lines: quote.lines.map((x: any, j: number) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  </label>
                  <label style={{ flex: "0 1 80px", fontSize: 12 }}>
                    <span className="nv-muted">Qté</span>
                    <input type="number" min={1} className="nv-input" value={l.qty} onChange={(e) => setQuote({ ...quote, lines: quote.lines.map((x: any, j: number) => (j === i ? { ...x, qty: e.target.value } : x)) })} />
                  </label>
                  <label style={{ flex: "0 1 130px", fontSize: 12 }}>
                    <span className="nv-muted">Prix unitaire</span>
                    <input type="number" min={0} className="nv-input" value={l.unit_price} onChange={(e) => setQuote({ ...quote, lines: quote.lines.map((x: any, j: number) => (j === i ? { ...x, unit_price: e.target.value } : x)) })} />
                  </label>
                  <label style={{ flex: "0 1 80px", fontSize: 12 }}>
                    <span className="nv-muted">Jours</span>
                    <input type="number" min={1} className="nv-input" value={l.days} onChange={(e) => setQuote({ ...quote, lines: quote.lines.map((x: any, j: number) => (j === i ? { ...x, days: e.target.value } : x)) })} />
                  </label>
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" aria-label="Retirer la ligne" onClick={() => setQuote({ ...quote, lines: quote.lines.filter((_: any, j: number) => j !== i) })}>
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => setQuote({ ...quote, lines: [...quote.lines, { label: "", qty: 1, unit_price: "", days: 1 }] })}>
                + Ajouter une ligne
              </button>
              <div className="nv-row nv-row-3" style={{ marginTop: 12 }}>
                <F label="Transport (FCFA)" id="q-tr">
                  <input id="q-tr" type="number" min={0} className="nv-input" value={quote.transport_fee} onChange={(e) => setQuote({ ...quote, transport_fee: e.target.value })} />
                </F>
                <F label="Installation (FCFA)" id="q-set">
                  <input id="q-set" type="number" min={0} className="nv-input" value={quote.setup_fee} onChange={(e) => setQuote({ ...quote, setup_fee: e.target.value })} />
                </F>
                <F label="Caution (non additionnée)" id="q-dep">
                  <input id="q-dep" type="number" min={0} className="nv-input" value={quote.deposit_amount} onChange={(e) => setQuote({ ...quote, deposit_amount: e.target.value })} />
                </F>
              </div>
              <div className="nv-row">
                <F label="Valable jusqu’au" id="q-valid" error={errors.valid_until}>
                  <input id="q-valid" type="date" className="nv-input" value={quote.valid_until} onChange={(e) => setQuote({ ...quote, valid_until: e.target.value })} />
                </F>
                <F label="Conditions" id="q-cond">
                  <input id="q-cond" className="nv-input" maxLength={3000} value={quote.conditions} onChange={(e) => setQuote({ ...quote, conditions: e.target.value })} placeholder="Ex. Acompte 50 % à la confirmation" />
                </F>
              </div>
              <p className="nv-price-big" style={{ fontSize: 22 }}>Total du devis : {fcfa(quoteTotal)}</p>
              <p className="nv-hint">Chaque envoi crée une nouvelle version ; les versions précédentes restent dans l’historique.</p>
              <div className="nv-wizard-foot">
                <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setMode(null)}>
                  Annuler
                </button>
                <button type="button" className="nv-btn nv-btn-gold" onClick={sendQuote} disabled={busy}>
                  {busy ? "Envoi…" : "Envoyer le devis au client"}
                </button>
              </div>
            </div>
          )}

          {mode && mode !== "quote" && (
            <div className="nv-block" style={{ borderColor: "var(--nv-gold)" }}>
              <h3 style={{ marginTop: 0 }}>
                {{ note: "Note interne", to_process: "Prendre en charge", accept_offline: "Accord du client reçu", confirm: "Confirmer la location", start: "Matériel remis / livré", complete: "Retour du matériel", logistics: "Statut logistique", refuse: "Refuser la demande", cancel: "Annuler le dossier" }[mode]}
              </h3>
              {mode === "confirm" && <p className="nv-hint">La confirmation vérifie le stock disponible sur la période et immobilise les quantités.</p>}
              {mode === "logistics" && (
                <F label="Statut logistique" id="rr-log">
                  <select id="rr-log" className="nv-select" value={logistics} onChange={(e) => setLogistics(e.target.value)}>
                    {Object.entries(data.logistics_statuses || {}).map(([k, v]: any) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </F>
              )}
              <F label={mode === "note" ? "Note (interne) *" : mode === "cancel" ? "Motif de l’annulation *" : "Message (facultatif)"} id="rr-msg">
                <textarea id="rr-msg" className="nv-textarea" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
              </F>
              <div className="nv-wizard-foot">
                <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setMode(null)}>
                  Annuler
                </button>
                <button
                  type="button"
                  className={`nv-btn ${mode === "refuse" || mode === "cancel" ? "nv-btn-danger" : "nv-btn-gold"}`}
                  disabled={busy || ((mode === "note" || mode === "cancel") && !message.trim())}
                  onClick={() => act(mode, mode === "logistics" ? { logistics_status: logistics } : {})}
                >
                  {busy ? "Envoi…" : "Valider"}
                </button>
              </div>
            </div>
          )}

          {!mode && (
            <div className="nv-flex" style={{ flexWrap: "wrap", gap: 8 }}>
              {req.status === "new" && (
                <button type="button" className="nv-btn nv-btn-outline" onClick={() => setMode("to_process")}>
                  Prendre en charge
                </button>
              )}
              {open && (
                <button type="button" className="nv-btn nv-btn-violet" onClick={startQuote}>
                  {data.quotes?.length ? "Nouvelle version du devis" : "Créer le devis"}
                </button>
              )}
              {req.status === "quote_sent" && (
                <button type="button" className="nv-btn nv-btn-outline" onClick={() => setMode("accept_offline")}>
                  Accord du client reçu (hors ligne)
                </button>
              )}
              {req.status === "accepted" && (
                <button type="button" className="nv-btn nv-btn-gold" onClick={() => setMode("confirm")}>
                  Confirmer la location
                </button>
              )}
              {req.status === "confirmed" && (
                <button type="button" className="nv-btn nv-btn-gold" onClick={() => setMode("start")}>
                  Matériel remis / livré
                </button>
              )}
              {req.status === "in_progress" && (
                <button type="button" className="nv-btn nv-btn-gold" onClick={() => setMode("complete")}>
                  Matériel retourné — clôturer
                </button>
              )}
              {["confirmed", "in_progress"].includes(req.status) && (
                <button type="button" className="nv-btn nv-btn-outline" onClick={() => setMode("logistics")}>
                  Statut logistique
                </button>
              )}
              {open && (
                <button type="button" className="nv-btn nv-btn-danger" onClick={() => setMode("refuse")}>
                  Refuser
                </button>
              )}
              {["confirmed", "in_progress", "accepted"].includes(req.status) && (
                <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setMode("cancel")}>
                  Annuler le dossier
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
