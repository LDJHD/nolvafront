"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiError, fcfa, fieldErrors, frDate, myVenueApi, whatsappLink } from "@/lib/marketplace";
import { F, Modal } from "../fields";

type Notify = (ok: boolean, text: string) => void;

const STATUS_OPTIONS: [string, string][] = [
  ["", "Tous les états"],
  ["open", "À traiter (en cours)"],
  ["received", "Reçue"],
  ["discussing", "En discussion"],
  ["offer_sent", "Offre envoyée"],
  ["accepted", "Acceptée"],
  ["confirmed", "Confirmée"],
  ["refused", "Refusée"],
  ["cancelled", "Annulée"],
];

const STATUS_CLASS: Record<string, string> = {
  received: "nv-badge-gold",
  discussing: "nv-badge-violet",
  offer_sent: "nv-badge-violet",
  accepted: "nv-badge-warn",
  confirmed: "nv-badge-success",
  refused: "nv-badge-danger",
  cancelled: "nv-badge-muted",
};

export function RequestBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`nv-badge ${STATUS_CLASS[status] || "nv-badge-muted"}`}>{label || status}</span>;
}

function age(created: string) {
  const h = (Date.now() - new Date(created).getTime()) / 36e5;
  if (h < 1) return "il y a moins d’1 h";
  if (h < 24) return `il y a ${Math.floor(h)} h`;
  return `il y a ${Math.floor(h / 24)} j`;
}

export default function RequestsTab({ spaces, notify, openId, setOpenId, onChanged }: { spaces: any[]; notify: Notify; openId: number | null; setOpenId: (id: number | null) => void; onChanged: () => void }) {
  const [filters, setFilters] = useState({ space_id: "", status: "open", from: "", to: "", sort: "", age: "" });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const set = (k: string, v: string) => setFilters((f) => ({ ...f, [k]: v }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { age: _a, ...params } = filters;
      const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v));
      const r = await myVenueApi.requests(clean);
      setRows(r.data.data || []);
    } catch (e) {
      notify(false, apiError(e));
    } finally {
      setLoading(false);
    }
  }, [filters.space_id, filters.status, filters.from, filters.to, filters.sort]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    if (!filters.age) return rows;
    return rows.filter((r) => {
      const h = (Date.now() - new Date(r.created_at).getTime()) / 36e5;
      return filters.age === "24h" ? h <= 24 : filters.age === "3d" ? h > 72 : true;
    });
  }, [rows, filters.age]);

  return (
    <div>
      <h2>Demandes</h2>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="rq-space">
          Salle
        </label>
        <select id="rq-space" className="nv-select" value={filters.space_id} onChange={(e) => set("space_id", e.target.value)}>
          <option value="">Toutes les salles</option>
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="rq-status">
          État
        </label>
        <select id="rq-status" className="nv-select" value={filters.status} onChange={(e) => set("status", e.target.value)}>
          {STATUS_OPTIONS.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="rq-age">
          Ancienneté
        </label>
        <select id="rq-age" className="nv-select" value={filters.age} onChange={(e) => set("age", e.target.value)}>
          <option value="">Toute ancienneté</option>
          <option value="24h">Reçues depuis moins de 24 h</option>
          <option value="3d">Reçues il y a plus de 3 jours</option>
        </select>
        <label className="nv-sr-only" htmlFor="rq-sort">
          Tri
        </label>
        <select id="rq-sort" className="nv-select" value={filters.sort} onChange={(e) => set("sort", e.target.value)}>
          <option value="">Plus récentes d’abord</option>
          <option value="oldest">Plus anciennes d’abord</option>
          <option value="event_date">Par date d’événement</option>
        </select>
      </div>
      <div className="nv-toolbar">
        <label className="nv-label" htmlFor="rq-from" style={{ margin: 0 }}>
          Événement du
        </label>
        <input id="rq-from" type="date" className="nv-input" value={filters.from} onChange={(e) => set("from", e.target.value)} />
        <label className="nv-label" htmlFor="rq-to" style={{ margin: 0 }}>
          au
        </label>
        <input id="rq-to" type="date" className="nv-input" value={filters.to} onChange={(e) => set("to", e.target.value)} />
      </div>

      {loading ? (
        <p className="nv-muted">Chargement…</p>
      ) : !list.length ? (
        <div className="nv-empty">
          <p>Aucune demande ne correspond à ces filtres.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Salle</th>
                <th>Client</th>
                <th>Date de l’événement</th>
                <th>Formule</th>
                <th>État</th>
                <th>Reçue</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={r.status === "received" ? "is-unread" : ""}>
                  <td data-label="Référence">
                    <strong>{r.reference}</strong>
                    {r.kind === "custom" && <div className="nv-muted" style={{ fontSize: 12 }}>Offre personnalisée</div>}
                  </td>
                  <td data-label="Salle">{r.space_name}</td>
                  <td data-label="Client">
                    {r.client_name}
                    {r.guests ? <div className="nv-muted" style={{ fontSize: 12 }}>{r.guests} invités</div> : null}
                  </td>
                  <td data-label="Date">{frDate(r.event_date)}</td>
                  <td data-label="Formule">{r.package_name || <span className="nv-muted">Sur mesure</span>}</td>
                  <td data-label="État">
                    <RequestBadge status={r.status} label={r.status_label} />
                  </td>
                  <td data-label="Reçue">{age(r.created_at)}</td>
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
        <RequestDetail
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

/* ─────────────────────────── Dossier d'une demande ─────────────────────────── */

function RequestDetail({ id, notify, onClose, onChanged }: { id: number; notify: Notify; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<any | null>(null);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [offer, setOffer] = useState({ amount: "", valid_until: "", conditions: "" });
  const [blockDate, setBlockDate] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    myVenueApi
      .request(id)
      .then((r) => {
        setData(r.data);
        setOffer((o) => ({ ...o, amount: o.amount || (r.data.request.amount_snapshot != null ? String(r.data.request.amount_snapshot) : "") }));
      })
      .catch((e) => setErr(apiError(e)));
  }, [id]);
  useEffect(load, [load]);

  const act = async (action: string, extra: any = {}) => {
    setBusy(true);
    setErrors({});
    try {
      const r = await myVenueApi.requestAction(id, { action, message: message.trim() || undefined, ...extra });
      notify(true, r.data?.message || "Dossier mis à jour");
      setMode(null);
      setMessage("");
      load();
      onChanged();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const req = data?.request;
  const closed = req && ["confirmed", "refused", "cancelled"].includes(req.status);
  const pkg = req?.package;

  return (
    <Modal title={req ? `Demande ${req.reference}` : "Demande"} onClose={onClose} wide>
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      {!data ? (
        !err && <p className="nv-muted">Chargement…</p>
      ) : (
        <div>
          <div className="nv-between" style={{ flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <RequestBadge status={req.status} label={req.status_label} />
            <span className="nv-muted" style={{ fontSize: 14 }}>
              Reçue le {frDate(req.created_at, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div className="nv-grid nv-grid-2" style={{ alignItems: "start" }}>
            <div className="nv-kv">
              <div>
                <span>Salle</span>
                <strong>{data.space?.name}</strong>
              </div>
              <div>
                <span>Date</span>
                <strong>
                  {frDate(req.event_date)}
                  {req.time_start ? ` · ${req.time_start}${req.time_end ? `–${req.time_end}` : ""}` : ""}
                </strong>
              </div>
              <div>
                <span>Agenda de la salle ce jour</span>
                <strong>{data.date_status === "blocked" ? "Bloquée" : data.date_status === "free" ? "Déclarée libre" : data.date_status === "tentative" ? "À confirmer" : "Non renseignée"}</strong>
              </div>
              <div>
                <span>Invités</span>
                <strong>{req.guests || "—"}</strong>
              </div>
              <div>
                <span>Type d’événement</span>
                <strong>{req.event_type || "—"}</strong>
              </div>
              <div>
                <span>Formule</span>
                <strong>{pkg?.name || "Offre personnalisée"}</strong>
              </div>
              <div>
                <span>Prix affiché lors de la demande</span>
                <strong>{req.amount_snapshot != null ? fcfa(req.amount_snapshot) : "Sur devis"}</strong>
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
              <a className="nv-btn nv-btn-whatsapp nv-btn-sm" href={whatsappLink(req.client_phone, `Bonjour ${req.client_name}, concernant votre demande ${req.reference} sur NOLVA pour le ${frDate(req.event_date)}…`)} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <p className="nv-hint" style={{ marginTop: 8 }}>
                Coordonnées visibles uniquement par vous.
              </p>
            </div>
          </div>

          {(req.message || req.custom_needs) && (
            <div className="nv-block">
              <h3 style={{ marginTop: 0 }}>Message du client</h3>
              {req.message && <p className="nv-pre">{req.message}</p>}
              {req.custom_needs && <p className="nv-pre">{req.custom_needs}</p>}
            </div>
          )}

          {data.offers?.length > 0 && (
            <div className="nv-block">
              <h3 style={{ marginTop: 0 }}>Offres envoyées</h3>
              <ul className="nv-list">
                {data.offers.map((o: any) => (
                  <li key={o.id}>
                    <strong>v{o.version}</strong> — {o.amount_snapshot != null ? fcfa(o.amount_snapshot) : "—"}
                    {o.valid_until ? ` · valable jusqu’au ${frDate(o.valid_until)}` : ""} ·{" "}
                    <span className="nv-muted">{o.status === "sent" ? "En attente du client" : o.status === "accepted" ? "Acceptée par le client" : o.status === "refused" ? "Refusée par le client" : "Remplacée"}</span>
                    {o.conditions && <div className="nv-muted nv-pre" style={{ fontSize: 13 }}>{o.conditions}</div>}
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
                  <strong>{h.label}</strong> {h.actor === "client" ? "· client" : h.actor === "owner" ? "· vous" : ""}
                  {h.note && <div className="nv-muted">{h.note}</div>}
                </li>
              ))}
            </ol>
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
          </div>

          {mode && (
            <div className="nv-block" style={{ borderColor: "var(--nv-gold)" }}>
              <h3 style={{ marginTop: 0 }}>
                {{ note: "Note interne", discuss: "Répondre / proposer une modification", offer: "Envoyer une offre", accept: "Accepter sous conditions", confirm: "Confirmer la réservation", refuse: "Refuser la demande", cancel: "Annuler le dossier" }[mode]}
              </h3>
              {mode === "offer" && (
                <>
                  <div className="nv-row">
                    <F label="Montant proposé (FCFA) *" id="of-amount" error={errors.amount}>
                      <input id="of-amount" type="number" min={0} className="nv-input" value={offer.amount} onChange={(e) => setOffer({ ...offer, amount: e.target.value })} />
                    </F>
                    <F label="Offre valable jusqu’au" id="of-valid" error={errors.valid_until}>
                      <input id="of-valid" type="date" className="nv-input" value={offer.valid_until} onChange={(e) => setOffer({ ...offer, valid_until: e.target.value })} />
                    </F>
                  </div>
                  <F label="Conditions (acompte, caution, horaires…)" id="of-cond">
                    <textarea id="of-cond" className="nv-textarea" maxLength={3000} value={offer.conditions} onChange={(e) => setOffer({ ...offer, conditions: e.target.value })} />
                  </F>
                  <p className="nv-hint">Le montant envoyé est conservé dans l’historique, même si vous modifiez la formule ensuite.</p>
                </>
              )}
              {mode === "confirm" && (
                <>
                  <p className="nv-hint">Confirmez uniquement après vérification des conditions (acompte, pièces, etc.).</p>
                  <label className="nv-check" style={{ marginBottom: 8 }}>
                    <input type="checkbox" checked={blockDate} onChange={(e) => setBlockDate(e.target.checked)} /> Bloquer le {frDate(req.event_date)} dans l’agenda de « {data.space?.name} »
                  </label>
                </>
              )}
              <F label={mode === "note" ? "Note (jamais visible par le client) *" : mode === "discuss" ? "Message au client *" : "Message au client (facultatif)"} id="rq-msg">
                <textarea id="rq-msg" className="nv-textarea" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
              </F>
              <div className="nv-wizard-foot">
                <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setMode(null)}>
                  Annuler
                </button>
                <button
                  type="button"
                  className={`nv-btn ${mode === "refuse" || mode === "cancel" ? "nv-btn-danger" : "nv-btn-gold"}`}
                  disabled={busy || ((mode === "note" || mode === "discuss") && !message.trim()) || (mode === "offer" && offer.amount === "")}
                  onClick={() =>
                    act(
                      mode,
                      mode === "offer"
                        ? { amount: Number(offer.amount), valid_until: offer.valid_until || null, conditions: offer.conditions || null, package_id: req.package_id || undefined }
                        : mode === "confirm"
                          ? { block_date: blockDate }
                          : {}
                    )
                  }
                >
                  {busy ? "Envoi…" : "Valider"}
                </button>
              </div>
            </div>
          )}

          {!mode && !closed && (
            <div className="nv-flex" style={{ flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => setMode("discuss")}>
                Répondre / proposer une modification
              </button>
              <button type="button" className="nv-btn nv-btn-violet" onClick={() => setMode("offer")}>
                Envoyer une offre
              </button>
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => setMode("accept")}>
                Accepter sous conditions
              </button>
              <button type="button" className="nv-btn nv-btn-gold" onClick={() => setMode("confirm")}>
                Confirmer la réservation
              </button>
              <button type="button" className="nv-btn nv-btn-danger" onClick={() => setMode("refuse")}>
                Refuser
              </button>
            </div>
          )}
          {!mode && req.status === "confirmed" && (
            <button type="button" className="nv-btn nv-btn-danger" onClick={() => setMode("cancel")}>
              Annuler la réservation
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
