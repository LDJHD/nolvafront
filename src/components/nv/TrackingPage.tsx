"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { apiError, fcfa, frDate, rentalApi, venuesApi, whatsappLink } from "@/lib/marketplace";

const VENUE_STEPS = [
  ["received", "Reçue"],
  ["discussing", "En discussion"],
  ["offer_sent", "Offre envoyée"],
  ["accepted", "Acceptée"],
  ["confirmed", "Confirmée"],
];
const RENTAL_STEPS = [
  ["new", "Envoyée"],
  ["to_process", "À traiter"],
  ["quote_sent", "Devis envoyé"],
  ["accepted", "Accepté"],
  ["confirmed", "Confirmée"],
  ["completed", "Terminée"],
];
const OPEN_VENUE = ["received", "discussing", "offer_sent", "accepted"];
const OPEN_RENTAL = ["new", "to_process", "quote_sent", "negotiating", "accepted"];

function dt(v?: string) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Suivi d'une demande (salle ou location) par lien sécurisé ou compte connecté. */
export default function TrackingPage({ kind, reference }: { kind: "salle" | "location"; reference: string }) {
  const sp = useSearchParams();
  const token = sp?.get("token") || "";
  const api = kind === "salle" ? venuesApi : rentalApi;
  const { data, error, isLoading, mutate } = useSWR(["nv-track", kind, reference, token], () => api.track(reference, token).then((r) => r.data));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const act = async (action: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.respond(reference, { action, message: msg, token });
      setMsg("");
      setFeedback({ ok: true, text: "Votre réponse a été transmise." });
      await mutate();
    } catch (e) {
      setFeedback({ ok: false, text: apiError(e) });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <div className="nv-spinner" role="status" aria-label="Chargement" />;
  if (error || !data?.request) {
    return (
      <main className="nv-scope nv-container nv-section">
        <div className="nv-empty">
          <p>Demande introuvable ou lien invalide. Vérifiez le lien reçu, ou connectez-vous au compte utilisé pour la demande.</p>
          <div className="nv-empty-actions">
            <Link href="/mes-demandes" className="nv-btn nv-btn-violet">
              Mes demandes
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const r = data.request;
  const owner = kind === "salle" ? data.venue : data.agency;
  const steps = kind === "salle" ? VENUE_STEPS : RENTAL_STEPS;
  const statusKey = r.status === "negotiating" ? "quote_sent" : r.status === "in_progress" ? "confirmed" : r.status;
  const currentIdx = steps.findIndex(([k]) => k === statusKey);
  const closed = ["refused", "cancelled"].includes(r.status);
  const open = (kind === "salle" ? OPEN_VENUE : OPEN_RENTAL).includes(r.status);
  const offers: any[] = kind === "salle" ? r.offers || [] : r.quotes || [];
  const pendingOffer = offers.find((o) => o.status === "sent");
  const wa = whatsappLink(owner?.whatsapp || owner?.phone, `Bonjour, je vous contacte au sujet de ma demande ${r.reference} sur NOLVA.`);

  return (
    <main className="nv-scope nv-bg-lavender" style={{ minHeight: "70vh" }}>
      <div className="nv-container" style={{ paddingTop: 28, paddingBottom: 56, maxWidth: 860 }}>
        <p className="nv-muted" style={{ marginBottom: 4 }}>
          {kind === "salle" ? "Demande de salle" : "Demande de location"} · {r.reference}
        </p>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px" }}>
          {kind === "salle" ? data.space?.name : owner?.name}
        </h1>
        <p style={{ margin: 0 }}>
          Statut : <span className={`nv-badge ${closed ? "nv-badge-danger" : r.status === "confirmed" ? "nv-badge-success" : "nv-badge-violet"}`}>{r.status_label}</span>
        </p>
        {closed ? (
          r.close_reason && <p className="nv-muted">Motif : {r.close_reason}</p>
        ) : (
          <div className="nv-steps" aria-label="Avancement">
            {steps.map(([k, l], i) => (
              <div key={k} className={`nv-step${i < currentIdx ? " is-done" : i === currentIdx ? " is-current" : ""}`}>
                {l}
              </div>
            ))}
          </div>
        )}
        {kind === "salle" && r.status === "received" && (
          <p className="nv-alert">Demande envoyée. Le gestionnaire doit encore confirmer la disponibilité.</p>
        )}
        {kind === "salle" && r.status === "accepted" && (
          <p className="nv-alert nv-alert-warn">Offre acceptée. La réservation sera « Confirmée » uniquement après validation explicite du gestionnaire.</p>
        )}

        {pendingOffer && (
          <section className="nv-block" style={{ borderColor: "var(--nv-gold)", borderWidth: 2 }} aria-labelledby="t-offer">
            <h2 id="t-offer">{kind === "salle" ? `Offre du gestionnaire (version ${pendingOffer.version})` : `Devis (version ${pendingOffer.version})`}</h2>
            {kind === "location" && pendingOffer.lines?.length > 0 && <Lines lines={pendingOffer.lines} />}
            <div className="nv-recap">
              {kind === "location" && Number(pendingOffer.transport_fee) > 0 && (
                <div>
                  <span>Transport</span>
                  <strong>{fcfa(pendingOffer.transport_fee)}</strong>
                </div>
              )}
              {kind === "location" && Number(pendingOffer.setup_fee) > 0 && (
                <div>
                  <span>Installation</span>
                  <strong>{fcfa(pendingOffer.setup_fee)}</strong>
                </div>
              )}
              <div>
                <span>Montant</span>
                <strong>{fcfa(kind === "salle" ? pendingOffer.amount : pendingOffer.total)}</strong>
              </div>
              {kind === "location" && Number(pendingOffer.deposit_amount) > 0 && (
                <div>
                  <span>Caution (non incluse dans le total)</span>
                  <strong>{fcfa(pendingOffer.deposit_amount)}</strong>
                </div>
              )}
              {pendingOffer.valid_until && (
                <div>
                  <span>Valable jusqu’au</span>
                  <strong>{frDate(pendingOffer.valid_until)}</strong>
                </div>
              )}
            </div>
            {pendingOffer.conditions && <p className="nv-pre">{pendingOffer.conditions}</p>}
            <div className="nv-field">
              <label htmlFor="t-msg">Message (facultatif)</label>
              <textarea id="t-msg" className="nv-textarea" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={1500} />
            </div>
            <div className="nv-flex">
              <button type="button" className="nv-btn nv-btn-gold" disabled={busy} onClick={() => act(kind === "salle" ? "accept_offer" : "accept_quote", "Confirmez-vous l’acceptation de cette proposition ?")}>
                {kind === "salle" ? "Accepter l’offre" : "Accepter le devis"}
              </button>
              {kind === "location" && (
                <button type="button" className="nv-btn nv-btn-outline" disabled={busy} onClick={() => act("request_change")}>
                  Demander une modification
                </button>
              )}
              <button type="button" className="nv-btn nv-btn-danger" disabled={busy} onClick={() => act(kind === "salle" ? "refuse_offer" : "refuse_quote", "Refuser cette proposition ?")}>
                Refuser
              </button>
            </div>
          </section>
        )}

        {feedback && <p className={`nv-alert ${feedback.ok ? "nv-alert-success" : "nv-alert-error"}`}>{feedback.text}</p>}

        <section className="nv-block" aria-labelledby="t-recap">
          <h2 id="t-recap">Récapitulatif</h2>
          <div className="nv-recap">
            {kind === "salle" ? (
              <>
                <div>
                  <span>Établissement</span>
                  <strong>{owner?.name}</strong>
                </div>
                <div>
                  <span>Salle</span>
                  <strong>{data.space?.slug ? <Link href={`/salles/${data.space.slug}`} className="nv-link">{data.space.name}</Link> : data.space?.name}</strong>
                </div>
                <div>
                  <span>Formule</span>
                  <strong>{r.package?.name || (r.kind === "custom" ? "Offre personnalisée" : "—")}</strong>
                </div>
                {r.amount_snapshot !== null && r.amount_snapshot !== undefined && (
                  <div>
                    <span>Prix annoncé lors de la demande</span>
                    <strong>{fcfa(r.amount_snapshot)}</strong>
                  </div>
                )}
                <div>
                  <span>Date</span>
                  <strong>
                    {frDate(r.event_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    {r.time_start ? ` · ${String(r.time_start).slice(0, 5)}${r.time_end ? `–${String(r.time_end).slice(0, 5)}` : ""}` : ""}
                  </strong>
                </div>
                <div>
                  <span>Invités</span>
                  <strong>{r.guests}</strong>
                </div>
                <div>
                  <span>Type d’événement</span>
                  <strong>{r.event_type}</strong>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span>Agence</span>
                  <strong>{owner?.slug ? <Link href={`/prestataires/location/${owner.slug}`} className="nv-link">{owner.name}</Link> : owner?.name}</strong>
                </div>
                <div>
                  <span>Période</span>
                  <strong>
                    {frDate(r.start_date, { day: "numeric", month: "long" })} → {frDate(r.end_date, { day: "numeric", month: "long", year: "numeric" })}
                  </strong>
                </div>
                {r.delivery_address && (
                  <div>
                    <span>Adresse</span>
                    <strong>{r.delivery_address}</strong>
                  </div>
                )}
                <div>
                  <span>Estimation indicative</span>
                  <strong>
                    {r.estimate_total ? fcfa(r.estimate_total) : "Sur devis"}
                    {r.has_unknown_prices ? " + articles sur devis" : ""}
                  </strong>
                </div>
              </>
            )}
          </div>
          {kind === "location" && <Lines lines={r.lines || []} />}
          {(r.custom_needs || r.message || r.comment) && <p className="nv-pre nv-muted">{r.custom_needs || r.message || r.comment}</p>}
        </section>

        {offers.filter((o) => o !== pendingOffer).length > 0 && (
          <section className="nv-block" aria-labelledby="t-hist-offers">
            <h2 id="t-hist-offers">Propositions précédentes</h2>
            <ul className="nv-list">
              {offers
                .filter((o) => o !== pendingOffer)
                .map((o) => (
                  <li key={o.id}>
                    Version {o.version} — {fcfa(kind === "salle" ? o.amount : o.total)} — {o.status === "accepted" ? "acceptée" : o.status === "refused" ? "refusée" : o.status === "superseded" ? "remplacée" : o.status}
                  </li>
                ))}
            </ul>
          </section>
        )}

        <section className="nv-block" aria-labelledby="t-history">
          <h2 id="t-history">Historique</h2>
          <ol className="nv-timeline">
            {(r.history || [])
              .slice()
              .reverse()
              .map((h: any, i: number) => (
                <li key={i}>
                  <time>{dt(h.at)}</time>
                  <strong>{h.label}</strong>
                  {h.actor === "client" ? " · vous" : h.actor ? " · " + (kind === "salle" ? "gestionnaire" : "agence") : ""}
                  {h.note ? <div className="nv-pre">{h.note}</div> : null}
                </li>
              ))}
          </ol>
        </section>

        {open && (
          <section className="nv-block" aria-labelledby="t-reply">
            <h2 id="t-reply">Écrire {kind === "salle" ? "au gestionnaire" : "à l’agence"}</h2>
            {!pendingOffer && (
              <div className="nv-field">
                <label htmlFor="t-msg2">Message</label>
                <textarea id="t-msg2" className="nv-textarea" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={1500} />
              </div>
            )}
            <div className="nv-flex">
              {!pendingOffer && (
                <button type="button" className="nv-btn nv-btn-violet" disabled={busy || !msg.trim()} onClick={() => act("message")}>
                  Envoyer
                </button>
              )}
              {wa && (
                <a className="nv-btn nv-whatsapp" href={wa} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              )}
              <button type="button" className="nv-btn nv-btn-danger" disabled={busy} onClick={() => act("cancel", "Annuler définitivement cette demande ?")}>
                Annuler ma demande
              </button>
            </div>
          </section>
        )}
        <p className="nv-muted" style={{ fontSize: 13 }}>
          Retrouvez toutes vos demandes dans <Link href="/mes-demandes" className="nv-link">Mes demandes</Link> (compte NOLVA requis).
        </p>
      </div>
    </main>
  );
}

function Lines({ lines }: { lines: any[] }) {
  if (!lines.length) return null;
  return (
    <div className="nv-table-wrap" style={{ marginBottom: 12 }}>
      <table className="nv-table nv-table-cards">
        <thead>
          <tr>
            <th>Article</th>
            <th>Qté</th>
            <th>Prix unitaire</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td data-label="Article">
                {l.name}
                {l.variant?.label ? ` — ${l.variant.label}` : ""}
                {l.services?.length ? <div className="nv-muted" style={{ fontSize: 12 }}>{l.services.map((s: any) => s.label).join(", ")}</div> : null}
              </td>
              <td data-label="Qté">{l.qty}</td>
              <td data-label="Prix unitaire">{l.unit_price === null || l.unit_price === undefined ? "Sur devis" : fcfa(l.unit_price)}</td>
              <td data-label="Total">{l.line_total === null || l.line_total === undefined ? "Sur devis" : fcfa(l.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
