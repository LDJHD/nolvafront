"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { notificationsApi } from "@/lib/api";
import { apiError, fieldErrors, frDate, myVenueApi } from "@/lib/marketplace";
import { F, Modal } from "../fields";
import { VenueInsights } from "../Insights";

type Notify = (ok: boolean, text: string) => void;

/* ─────────────────────────── Promotions ─────────────────────────── */

const emptyPromo = { title: "", description: "", discount_type: "percent", discount_value: "", starts_at: "", ends_at: "", space_ids: [] as number[], package_ids: [] as number[], conditions: "", status: "active" };

const toInputDate = (v?: string | null) => (v ? String(v).slice(0, 10) : "");

export function PromotionsTab({ spaces, notify, onChanged }: { spaces: any[]; notify: Notify; onChanged: () => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    myVenueApi
      .promotions()
      .then((r) => setRows(r.data.data || []))
      .catch((e) => notify(false, apiError(e)));
  }, [notify]);
  useEffect(load, [load]);

  const save = async () => {
    setBusy(true);
    setErrors({});
    const data = { ...editing, discount_value: Number(editing.discount_value), starts_at: editing.starts_at ? `${editing.starts_at} 00:00:00` : null, ends_at: editing.ends_at ? `${editing.ends_at} 23:59:59` : null };
    try {
      const r = editing.id ? await myVenueApi.updatePromotion(editing.id, data) : await myVenueApi.createPromotion(data);
      notify(true, r.data?.message || "Promotion enregistrée");
      setEditing(null);
      load();
      onChanged();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleId = (key: "space_ids" | "package_ids", id: number) =>
    setEditing((x: any) => ({ ...x, [key]: x[key].includes(id) ? x[key].filter((y: number) => y !== id) : [...x[key], id] }));

  const usable = spaces.filter((s) => s.publish_status !== "archived");

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Promotions</h2>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => { setErrors({}); setEditing({ ...emptyPromo }); }} disabled={!usable.length}>
          + Créer une promotion
        </button>
      </div>
      <p className="nv-hint">Une promotion s’applique uniquement aux salles ou formules que vous sélectionnez, pendant la période choisie. Le prix barré affiché correspond au tarif réel de la formule.</p>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !rows.length ? (
        <div className="nv-empty">
          <p>{usable.length ? "Aucune promotion pour le moment." : "Ajoutez d’abord une salle et ses formules."}</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Promotion</th>
                <th>Réduction</th>
                <th>Période</th>
                <th>Cible</th>
                <th>État</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td data-label="Promotion">
                    <strong>{p.title}</strong>
                  </td>
                  <td data-label="Réduction">{p.discount_type === "percent" ? `${p.discount_value} %` : `${Number(p.discount_value).toLocaleString("fr-FR")} FCFA`}</td>
                  <td data-label="Période">
                    {frDate(p.starts_at, { day: "numeric", month: "short" })} → {frDate(p.ends_at, { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td data-label="Cible">
                    {p.space_ids.length ? `${p.space_ids.length} salle(s)` : ""}
                    {p.space_ids.length && p.package_ids.length ? " · " : ""}
                    {p.package_ids.length ? `${p.package_ids.length} formule(s)` : ""}
                  </td>
                  <td data-label="État">
                    <span className={`nv-badge ${p.state === "En cours" ? "nv-badge-success" : p.state === "Programmée" ? "nv-badge-violet" : "nv-badge-muted"}`}>{p.state}</span>
                  </td>
                  <td data-label="Actions">
                    <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => { setErrors({}); setEditing({ ...emptyPromo, ...p, discount_value: String(p.discount_value), starts_at: toInputDate(p.starts_at), ends_at: toInputDate(p.ends_at), description: p.description || "", conditions: p.conditions || "" }); }}>
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-outline nv-btn-sm"
                        onClick={async () => {
                          try {
                            await myVenueApi.updatePromotion(p.id, { status: p.status === "active" ? "disabled" : "active" });
                            notify(true, p.status === "active" ? "Promotion désactivée" : "Promotion réactivée");
                            load();
                            onChanged();
                          } catch (e) {
                            notify(false, apiError(e));
                          }
                        }}
                      >
                        {p.status === "active" ? "Désactiver" : "Réactiver"}
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-danger nv-btn-sm"
                        onClick={async () => {
                          if (!window.confirm(`Supprimer la promotion « ${p.title} » ?`)) return;
                          try {
                            await myVenueApi.deletePromotion(p.id);
                            notify(true, "Promotion supprimée");
                            load();
                            onChanged();
                          } catch (e) {
                            notify(false, apiError(e));
                          }
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? "Modifier la promotion" : "Nouvelle promotion"} onClose={() => setEditing(null)} wide>
          <F label="Intitulé *" id="pr-title" error={errors.title}>
            <input id="pr-title" className="nv-input" maxLength={160} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Ex. Offre spéciale saison sèche" />
          </F>
          <F label="Description courte" id="pr-desc">
            <input id="pr-desc" className="nv-input" maxLength={400} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
          </F>
          <div className="nv-row">
            <F label="Type de réduction" id="pr-type">
              <select id="pr-type" className="nv-select" value={editing.discount_type} onChange={(e) => setEditing({ ...editing, discount_type: e.target.value })}>
                <option value="percent">Pourcentage (90 % max)</option>
                <option value="amount">Montant fixe (FCFA)</option>
              </select>
            </F>
            <F label="Valeur *" id="pr-val" error={errors.discount_value}>
              <input id="pr-val" type="number" min={1} className="nv-input" value={editing.discount_value} onChange={(e) => setEditing({ ...editing, discount_value: e.target.value })} />
            </F>
          </div>
          <div className="nv-row">
            <F label="Début *" id="pr-start" error={errors.starts_at}>
              <input id="pr-start" type="date" className="nv-input" value={editing.starts_at} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value })} />
            </F>
            <F label="Fin *" id="pr-end" error={errors.ends_at}>
              <input id="pr-end" type="date" className="nv-input" value={editing.ends_at} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value })} />
            </F>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
            <legend className="nv-label">Salles et formules concernées *</legend>
            {errors.space_ids && <p className="nv-error">{errors.space_ids}</p>}
            {usable.map((s) => (
              <div key={s.id} style={{ marginBottom: 8 }}>
                <label className="nv-check">
                  <input type="checkbox" checked={editing.space_ids.includes(s.id)} onChange={() => toggleId("space_ids", s.id)} /> <strong>{s.name}</strong> (toutes ses formules)
                </label>
                {s.packages?.length > 0 && (
                  <div style={{ paddingLeft: 26 }}>
                    {s.packages.map((p: any) => (
                      <label key={p.id} className="nv-check" style={{ fontSize: 14 }}>
                        <input type="checkbox" checked={editing.package_ids.includes(p.id)} onChange={() => toggleId("package_ids", p.id)} /> {p.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </fieldset>
          <F label="Conditions" id="pr-cond">
            <input id="pr-cond" className="nv-input" maxLength={400} value={editing.conditions} onChange={(e) => setEditing({ ...editing, conditions: e.target.value })} placeholder="Ex. Valable pour toute réservation confirmée avant le 31 janvier" />
          </F>
          <label className="nv-check" style={{ marginBottom: 12 }}>
            <input type="checkbox" checked={editing.status === "active"} onChange={(e) => setEditing({ ...editing, status: e.target.checked ? "active" : "disabled" })} /> Promotion active
          </label>
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setEditing(null)}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-gold" onClick={save} disabled={busy}>
              {busy ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ─────────────────────────── Statistiques ─────────────────────────── */

export function StatsTab({ notify }: { notify: Notify }) {
  const [data, setData] = useState<any | undefined>(undefined);
  useEffect(() => {
    myVenueApi
      .stats()
      .then((r) => setData(r.data.data))
      .catch((e) => {
        notify(false, apiError(e));
        setData(null);
      });
  }, [notify]);
  if (data === undefined) return <p className="nv-muted">Chargement…</p>;
  if (!data) return <div className="nv-empty"><p>Aucune statistique disponible.</p></div>;
  const rate = data.total_requests ? Math.round((data.confirmed / data.total_requests) * 100) : null;
  return (
    <div>
      <h2>Statistiques</h2>
      <VenueInsights onRequests={() => window.location.assign("?tab=demandes")} />
      <h3>Depuis l’ouverture</h3>
      <p className="nv-hint">Chiffres mesurés sur NOLVA uniquement (aucune estimation).</p>
      <div className="nv-stats">
        <div className="nv-stat">
          <span>Vues de la vitrine</span>
          <strong>{data.vitrine_views ?? 0}</strong>
        </div>
        <div className="nv-stat">
          <span>Demandes reçues</span>
          <strong>{data.total_requests}</strong>
        </div>
        <div className="nv-stat">
          <span>Réservations confirmées</span>
          <strong>{data.confirmed}</strong>
        </div>
        <div className="nv-stat">
          <span>Délai médian de 1re réponse</span>
          <strong>{data.median_first_response_hours !== null ? `${data.median_first_response_hours} h` : "—"}</strong>
        </div>
      </div>
      <div className="nv-table-wrap" style={{ marginTop: 16 }}>
        <table className="nv-table nv-table-cards">
          <thead>
            <tr>
              <th>Salle</th>
              <th>Vues de la fiche</th>
              <th>Demandes</th>
              <th>Confirmées</th>
              <th>Taux de confirmation</th>
            </tr>
          </thead>
          <tbody>
            {data.per_space.map((s: any) => (
              <tr key={s.id}>
                <td data-label="Salle">
                  <strong>{s.name}</strong>
                </td>
                <td data-label="Vues">{s.views ?? 0}</td>
                <td data-label="Demandes">{s.requests}</td>
                <td data-label="Confirmées">{s.confirmed}</td>
                <td data-label="Taux">{s.requests ? `${Math.round((s.confirmed / s.requests) * 100)} %` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rate !== null && <p className="nv-muted" style={{ marginTop: 8 }}>Taux de confirmation global : {rate} %</p>}
    </div>
  );
}

/* ─────────────────────────── Messages / notifications ─────────────────────────── */

export function MessagesTab({ notify, onOpenRequest }: { notify: Notify; onOpenRequest: (id: number) => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [all, setAll] = useState(false);
  const load = useCallback(() => {
    notificationsApi
      .list({ limit: 30 })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => {
        notify(false, apiError(e));
        setRows([]);
      });
  }, [notify]);
  useEffect(load, [load]);

  const list = (rows || []).filter((n) => all || String(n.kind || "").startsWith("venue_"));
  const meta = (n: any) => (typeof n.metadata === "string" ? (() => { try { return JSON.parse(n.metadata); } catch { return {}; } })() : n.metadata || {});

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Messages et notifications</h2>
        <div className="nv-flex" style={{ gap: 8 }}>
          <label className="nv-check">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Afficher toutes mes notifications NOLVA
          </label>
          <button
            type="button"
            className="nv-btn nv-btn-outline nv-btn-sm"
            onClick={async () => {
              await notificationsApi.markAllRead().catch(() => null);
              load();
            }}
          >
            Tout marquer comme lu
          </button>
        </div>
      </div>
      <p className="nv-hint">En V1, les alertes arrivent dans ce tableau de bord et par e-mail. Les échanges avec le client se font depuis chaque demande (réponse, offre) ou par téléphone / WhatsApp.</p>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !list.length ? (
        <div className="nv-empty">
          <p>Aucune notification pour vos salles.</p>
        </div>
      ) : (
        <ul className="nv-list" style={{ listStyle: "none", padding: 0 }}>
          {list.map((n) => {
            const m = meta(n);
            const reqId = Number(m.request_id) || Number((/[?&]id=(\d+)/.exec(String(m.link || "")) || [])[1]) || null;
            const unread = !(n.read_at || n.readAt);
            return (
              <li key={n.id} className="nv-block" style={{ margin: "0 0 8px", borderLeft: unread ? "4px solid var(--nv-gold)" : undefined }}>
                <div className="nv-between" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong>{n.title}</strong>
                  <span className="nv-muted" style={{ fontSize: 13 }}>{frDate(n.created_at || n.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                {n.body && <p style={{ margin: "4px 0 8px" }}>{n.body}</p>}
                <div className="nv-flex" style={{ gap: 8 }}>
                  {reqId && (
                    <button
                      type="button"
                      className="nv-btn nv-btn-violet nv-btn-sm"
                      onClick={() => {
                        notificationsApi.markRead(n.id).catch(() => null);
                        onOpenRequest(reqId);
                      }}
                    >
                      Ouvrir la demande
                    </button>
                  )}
                  {unread && (
                    <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => notificationsApi.markRead(n.id).then(load).catch(() => null)}>
                      Marquer comme lu
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Paramètres ─────────────────────────── */

export function SettingsTab({ venue, notify, reload }: { venue: any; notify: Notify; reload: () => Promise<any> }) {
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const published = venue?.publish_status === "published";
  const [confirm, setConfirm] = useState(false);

  const toggle = async () => {
    setBusy(true);
    setMissing([]);
    try {
      const r = published ? await myVenueApi.unpublish() : await myVenueApi.publish();
      notify(true, r.data?.message || "Mise à jour effectuée");
      await reload();
    } catch (e: any) {
      if (Array.isArray(e?.response?.data?.missing)) setMissing(e.response.data.missing);
      notify(false, apiError(e));
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  return (
    <div>
      <h2>Paramètres</h2>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Visibilité de la vitrine</h3>
        <p>
          État actuel : <strong>{published ? "Publiée" : venue?.publish_status === "hidden" ? "Masquée" : "Brouillon"}</strong>
        </p>
        <p className="nv-hint">Masquer la vitrine retire aussi vos salles des résultats publics. Les demandes en cours restent accessibles ici.</p>
        {missing.length > 0 && (
          <div className="nv-alert nv-alert-warn">
            À compléter : {missing.join(", ")}
          </div>
        )}
        <button type="button" className={`nv-btn ${published ? "nv-btn-outline" : "nv-btn-gold"}`} onClick={() => (published ? setConfirm(true) : toggle())} disabled={busy}>
          {published ? "Masquer ma vitrine" : "Publier ma vitrine"}
        </button>
        {published && venue?.slug && (
          <a className="nv-btn nv-btn-ghost" href={`/etablissements/${venue.slug}`} target="_blank" rel="noreferrer" style={{ marginLeft: 8 }}>
            Voir ma vitrine publique
          </a>
        )}
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Notifications</h3>
        <p>
          Les nouvelles demandes et réponses des clients vous sont signalées dans ce tableau de bord et par e-mail à{" "}
          <strong>{venue?.email || "l’adresse de votre compte NOLVA"}</strong>.
        </p>
        <p className="nv-hint">Modifiez l’adresse e-mail et le téléphone de contact dans l’onglet « Établissement ». Les alertes WhatsApp automatiques arriveront dans une version ultérieure.</p>
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Compte et confidentialité</h3>
        <p>Votre établissement est rattaché à votre compte NOLVA : aucun second compte n’est nécessaire.</p>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <Link className="nv-btn nv-btn-outline nv-btn-sm" href="/profile-edit">
            Modifier mon profil
          </Link>
          <Link className="nv-btn nv-btn-ghost nv-btn-sm" href="/confidentialite">
            Politique de confidentialité
          </Link>
          <Link className="nv-btn nv-btn-ghost nv-btn-sm" href="/contact-us">
            Contacter NOLVA
          </Link>
        </div>
      </div>
      {confirm && (
        <Modal title="Masquer la vitrine ?" onClose={() => setConfirm(false)}>
          <p>Votre vitrine et toutes vos salles ne seront plus visibles par le public. Vous pourrez la republier à tout moment.</p>
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setConfirm(false)}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-danger" onClick={toggle} disabled={busy}>
              Masquer
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
