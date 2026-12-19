"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiError, beninToday, fcfa, fieldErrors, frDate, myAgencyApi } from "@/lib/marketplace";
import { F, Modal } from "../fields";
import { AgencyInsights } from "../Insights";
import { RENTAL_STATUS_CLASS } from "./RentalRequestsTab";
import AgencyForm from "./AgencyForm";
import { useCategories } from "./CatalogueTab";

type Notify = (ok: boolean, text: string) => void;

function useProducts() {
  const [list, setList] = useState<any[]>([]);
  const [term, setTerm] = useState("");
  const load = useCallback(() => myAgencyApi.products({ search: term || undefined, per_page: 50, sort: "name" }).then((r) => setList(r.data.data || [])).catch(() => setList([])), [term]);
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);
  return { list, term, setTerm, reload: load };
}

/* ─────────────────────────── Locations & planning ─────────────────────────── */

const PERIODS: [string, string, number][] = [
  ["day", "Jour", 0],
  ["week", "Semaine", 6],
  ["month", "Mois", 29],
  ["quarter", "90 jours", 89],
];

export function PlanningTab({ notify, onOpenRequest, openBlockForm }: { notify: Notify; onOpenRequest: (id: number) => void; openBlockForm?: boolean }) {
  const [period, setPeriod] = useState("month");
  const [productId, setProductId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [reference, setReference] = useState("");
  const [refTerm, setRefTerm] = useState("");
  const { categories } = useCategories();
  const [data, setData] = useState<{ rentals: any[]; blocks: any[] } | null>(null);
  const [blockForm, setBlockForm] = useState<any | null>(openBlockForm ? { product_id: "", start_date: beninToday(), end_date: beninToday(), quantity: "", kind: "unavailable", note: "" } : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { list: products, term, setTerm } = useProducts();

  const span = PERIODS.find((p) => p[0] === period)?.[2] ?? 29;
  const from = beninToday();
  const to = beninToday(span);

  const load = useCallback(() => {
    myAgencyApi
      .planning({ from, to, product_id: productId || undefined, category_id: categoryId || undefined, reference: reference || undefined })
      .then((r) => setData(r.data))
      .catch((e) => notify(false, apiError(e)));
  }, [from, to, productId, categoryId, reference, notify]);
  useEffect(() => {
    const t = setTimeout(() => setReference(refTerm.trim()), 350);
    return () => clearTimeout(t);
  }, [refTerm]);
  useEffect(() => {
    load();
  }, [load]);

  // Agenda jour par jour : départs (livraisons) et retours
  const days = useMemo(() => {
    const map = new Map<string, { out: any[]; back: any[]; blocks: any[] }>();
    const get = (d: string) => {
      if (!map.has(d)) map.set(d, { out: [], back: [], blocks: [] });
      return map.get(d)!;
    };
    for (const r of data?.rentals || []) {
      if (r.start_date >= from && r.start_date <= to) get(r.start_date).out.push(r);
      if (r.end_date >= from && r.end_date <= to) get(r.end_date).back.push(r);
    }
    for (const b of data?.blocks || []) if (b.kind !== "booking") get(b.start_date < from ? from : b.start_date).blocks.push(b);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [data, from, to]);

  const saveBlock = async () => {
    setErrors({});
    try {
      const r = await myAgencyApi.createBlock({ ...blockForm, product_id: blockForm.product_id ? Number(blockForm.product_id) : null, quantity: blockForm.quantity === "" ? null : Number(blockForm.quantity) });
      notify(true, r.data.message);
      setBlockForm(null);
      load();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    }
  };

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Locations & planning</h2>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => setBlockForm({ product_id: "", start_date: beninToday(), end_date: beninToday(), quantity: "", kind: "unavailable", note: "" })}>
          + Bloquer une date
        </button>
      </div>
      <div className="nv-toolbar">
        <div className="nv-tabs" role="tablist" aria-label="Période" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={period === k} className={period === k ? "is-active" : ""} onClick={() => setPeriod(k)}>
              {l}
            </button>
          ))}
        </div>
        <label className="nv-sr-only" htmlFor="pl-prod">
          Équipement
        </label>
        <select id="pl-prod" className="nv-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Tous les équipements</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="pl-cat">
          Catégorie
        </label>
        <select id="pl-cat" className="nv-select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="pl-ref">
          Commande
        </label>
        <input id="pl-ref" className="nv-input" style={{ maxWidth: 200 }} placeholder="Commande (LOC-…)" value={refTerm} onChange={(e) => setRefTerm(e.target.value)} />
      </div>
      <p className="nv-hint">
        Du {frDate(from)} au {frDate(to)}. Les quantités sont immobilisées à la confirmation d’une location ; la disponibilité définitive reste confirmée au moment du devis.
      </p>
      {!data ? (
        <p className="nv-muted">Chargement…</p>
      ) : !days.length ? (
        <div className="nv-empty">
          <p>Aucune livraison, retour ou indisponibilité sur cette période.</p>
        </div>
      ) : (
        <div>
          {days.map(([d, v]) => (
            <div key={d} className="nv-block" style={{ marginBottom: 10 }}>
              <h3 style={{ marginTop: 0, fontSize: 16, textTransform: "capitalize" }}>{frDate(d, { weekday: "long", day: "numeric", month: "long" })}</h3>
              {v.out.map((r) => (
                <div key={`o${r.id}`} className="nv-between" style={{ gap: 8, padding: "6px 0", flexWrap: "wrap" }}>
                  <span>
                    <span className="nv-badge nv-badge-violet">Départ / livraison</span> <strong>{r.reference}</strong> — {r.client_name}
                    {r.delivery_address && <span className="nv-muted"> · {r.delivery_address}</span>}
                    <div className="nv-muted" style={{ fontSize: 13 }}>{r.items.join(", ")}</div>
                  </span>
                  <span className="nv-flex" style={{ gap: 6, alignItems: "center" }}>
                    <span className={`nv-badge ${RENTAL_STATUS_CLASS[r.status]}`}>{r.logistics_label || r.status_label}</span>
                    <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => onOpenRequest(r.id)}>
                      Dossier
                    </button>
                  </span>
                </div>
              ))}
              {v.back.map((r) => (
                <div key={`b${r.id}`} className="nv-between" style={{ gap: 8, padding: "6px 0", flexWrap: "wrap" }}>
                  <span>
                    <span className="nv-badge nv-badge-gold">Retour attendu</span> <strong>{r.reference}</strong> — {r.client_name}
                  </span>
                  <span className="nv-flex" style={{ gap: 6, alignItems: "center" }}>
                    <span className={`nv-badge ${RENTAL_STATUS_CLASS[r.status]}`}>{r.logistics_label || r.status_label}</span>
                    <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => onOpenRequest(r.id)}>
                      Dossier
                    </button>
                  </span>
                </div>
              ))}
              {v.blocks.map((b) => (
                <div key={`k${b.id}`} className="nv-between" style={{ gap: 8, padding: "6px 0", flexWrap: "wrap" }}>
                  <span>
                    <span className="nv-badge nv-badge-danger">{b.kind === "maintenance" ? "Maintenance" : "Indisponible"}</span> {b.product_name}
                    {b.quantity ? ` (${b.quantity})` : ""} — jusqu’au {frDate(b.end_date, { day: "numeric", month: "short" })}
                    {b.note && <span className="nv-muted"> · {b.note}</span>}
                  </span>
                  <button
                    type="button"
                    className="nv-btn nv-btn-ghost nv-btn-sm"
                    onClick={async () => {
                      try {
                        await myAgencyApi.deleteBlock(b.id);
                        notify(true, "Indisponibilité supprimée");
                        load();
                      } catch (e) {
                        notify(false, apiError(e));
                      }
                    }}
                  >
                    Supprimer
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {blockForm && (
        <Modal title="Bloquer une période" onClose={() => setBlockForm(null)}>
          <F label="Équipement (vide = toute l’agence)" id="bl-prod">
            <input className="nv-input" placeholder="Filtrer…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Filtrer les équipements" style={{ marginBottom: 6 }} />
            <select id="bl-prod" className="nv-select" value={blockForm.product_id} onChange={(e) => setBlockForm({ ...blockForm, product_id: e.target.value })}>
              <option value="">Toute l’agence (fermeture)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </F>
          <div className="nv-row">
            <F label="Du *" id="bl-from" error={errors.start_date}>
              <input id="bl-from" type="date" className="nv-input" value={blockForm.start_date} onChange={(e) => setBlockForm({ ...blockForm, start_date: e.target.value })} />
            </F>
            <F label="Au *" id="bl-to">
              <input id="bl-to" type="date" className="nv-input" value={blockForm.end_date} onChange={(e) => setBlockForm({ ...blockForm, end_date: e.target.value })} />
            </F>
          </div>
          <div className="nv-row">
            <F label="Quantité immobilisée (vide = tout)" id="bl-qty">
              <input id="bl-qty" type="number" min={1} className="nv-input" value={blockForm.quantity} onChange={(e) => setBlockForm({ ...blockForm, quantity: e.target.value })} />
            </F>
            <F label="Motif" id="bl-kind">
              <select id="bl-kind" className="nv-select" value={blockForm.kind} onChange={(e) => setBlockForm({ ...blockForm, kind: e.target.value })}>
                <option value="unavailable">Indisponible</option>
                <option value="maintenance">Maintenance / réparation</option>
              </select>
            </F>
          </div>
          <F label="Note" id="bl-note">
            <input id="bl-note" className="nv-input" maxLength={400} value={blockForm.note} onChange={(e) => setBlockForm({ ...blockForm, note: e.target.value })} />
          </F>
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setBlockForm(null)}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-gold" onClick={saveBlock}>
              Enregistrer
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ─────────────────────────── Stocks ─────────────────────────── */

const MOVES: [string, string][] = [
  ["add", "Ajout"],
  ["repair", "Réparation (sortie)"],
  ["loss", "Perte"],
  ["breakage", "Casse"],
  ["adjust", "Correction (nouvelle quantité)"],
];

export function StockTab({ notify }: { notify: Notify }) {
  const { list, term, setTerm, reload } = useProducts();
  const [moves, setMoves] = useState<any[] | null>(null);
  const [form, setForm] = useState<any | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const loadMoves = useCallback(() => myAgencyApi.stock().then((r) => setMoves(r.data.movements || [])).catch(() => setMoves([])), []);
  useEffect(() => {
    loadMoves();
  }, [loadMoves]);

  const save = async () => {
    setErrors({});
    try {
      const r = await myAgencyApi.stockMovement(form.product.id, { movement_type: form.type, quantity: Number(form.qty), reason: form.reason });
      notify(true, `${r.data.message} : ${r.data.stock_qty}`);
      setForm(null);
      reload();
      loadMoves();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    }
  };

  return (
    <div>
      <h2>Stocks</h2>
      <p className="nv-hint">Stock physique par article. Un article sans quantité reste « sur confirmation » et n’est jamais affiché comme disponible.</p>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="st-q">
          Rechercher
        </label>
        <input id="st-q" className="nv-input" placeholder="Rechercher un article" value={term} onChange={(e) => setTerm(e.target.value)} />
      </div>
      <div className="nv-table-wrap">
        <table className="nv-table nv-table-cards">
          <thead>
            <tr>
              <th>Article</th>
              <th>Stock</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td data-label="Article">
                  <strong>{p.name}</strong>
                </td>
                <td data-label="Stock">{p.stock_qty ?? <span className="nv-muted">Sur confirmation</span>}</td>
                <td data-label="Statut">{p.stock_qty !== null && p.stock_qty <= 0 ? <span className="nv-badge nv-badge-danger">Rupture</span> : <span className="nv-muted">{p.stock_label || ""}</span>}</td>
                <td data-label="">
                  <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => setForm({ product: p, type: "add", qty: "", reason: "" })}>
                    Mouvement
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 style={{ marginTop: 24 }}>Derniers mouvements</h3>
      {!moves?.length ? (
        <p className="nv-muted">Aucun mouvement enregistré.</p>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Date</th>
                <th>Article</th>
                <th>Type</th>
                <th>Variation</th>
                <th>Après</th>
                <th>Motif</th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id}>
                  <td data-label="Date">{frDate(m.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td data-label="Article">{m.product_name}</td>
                  <td data-label="Type">{MOVES.find((x) => x[0] === m.movement_type)?.[1] || m.movement_type}</td>
                  <td data-label="Variation">{m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}</td>
                  <td data-label="Après">{m.quantity_after ?? "—"}</td>
                  <td data-label="Motif">{m.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {form && (
        <Modal title={`Mouvement de stock — ${form.product.name}`} onClose={() => setForm(null)}>
          <p className="nv-muted">Stock actuel : {form.product.stock_qty ?? "non renseigné"}</p>
          <div className="nv-row">
            <F label="Type" id="mv-type">
              <select id="mv-type" className="nv-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {MOVES.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </F>
            <F label={form.type === "adjust" ? "Nouvelle quantité *" : "Quantité *"} id="mv-qty">
              <input id="mv-qty" type="number" min={0} className="nv-input" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
            </F>
          </div>
          <F label="Motif *" id="mv-reason" error={errors.reason}>
            <input id="mv-reason" className="nv-input" maxLength={400} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ex. 4 chaises cassées lors du mariage Houénou" />
          </F>
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setForm(null)}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-gold" disabled={form.qty === "" || !form.reason.trim()} onClick={save}>
              Enregistrer
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ─────────────────────────── Clients ─────────────────────────── */

export function ClientsTab({ notify, onOpenRequest }: { notify: Notify; onOpenRequest: (id: number) => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    myAgencyApi
      .clients()
      .then((r) => setRows(r.data.data || []))
      .catch((e) => {
        notify(false, apiError(e));
        setRows([]);
      });
  }, [notify]);
  const list = (rows || []).filter((c) => !q || `${c.name} ${c.phone} ${c.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <h2>Clients</h2>
      <p className="nv-hint">Coordonnées issues de vos dossiers, visibles uniquement par votre agence.</p>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="cl-q">
          Rechercher
        </label>
        <input id="cl-q" className="nv-input" placeholder="Nom, téléphone ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !list.length ? (
        <div className="nv-empty">
          <p>Aucun client pour le moment.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Client</th>
                <th>Contact</th>
                <th>Dossiers</th>
                <th>Locations confirmées</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.phone}>
                  <td data-label="Client">
                    <strong>{c.name}</strong>
                  </td>
                  <td data-label="Contact">
                    <a className="nv-link" href={`tel:${c.phone}`}>
                      {c.phone}
                    </a>
                    {c.email && <div style={{ fontSize: 13 }}>{c.email}</div>}
                  </td>
                  <td data-label="Dossiers">
                    <div className="nv-flex" style={{ gap: 4, flexWrap: "wrap" }}>
                      {c.requests.map((r: any) => (
                        <button key={r.id} type="button" className="nv-chip" onClick={() => onOpenRequest(r.id)} title={r.status_label}>
                          {r.reference}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td data-label="Confirmées">{c.confirmed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Statistiques ─────────────────────────── */

export function RentalStatsTab({ notify }: { notify: Notify }) {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<any | null>(null);
  useEffect(() => {
    myAgencyApi
      .stats({ days })
      .then((r) => setD(r.data))
      .catch((e) => notify(false, apiError(e)));
  }, [days, notify]);
  return (
    <div>
      <AgencyInsights onRequests={() => window.location.assign("?tab=demandes")} />
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Indicateurs détaillés</h2>
        <label className="nv-flex" style={{ gap: 6, alignItems: "center" }}>
          <span>Période</span>
          <select className="nv-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 jours</option>
            <option value={30}>30 jours</option>
            <option value={90}>90 jours</option>
            <option value={365}>12 mois</option>
          </select>
        </label>
      </div>
      {!d ? (
        <p className="nv-muted">Chargement…</p>
      ) : (
        <>
          <div className="nv-stats">
            <div className="nv-stat">
              <span>Vues de la vitrine (total)</span>
              <strong>{d.vitrine_views ?? 0}</strong>
            </div>
            <div className="nv-stat">
              <span>Vues des articles (total)</span>
              <strong>{d.product_views}</strong>
            </div>
            <div className="nv-stat">
              <span>Ajouts à une demande</span>
              <strong>{d.cart_adds}</strong>
            </div>
            <div className="nv-stat">
              <span>Demandes reçues</span>
              <strong>{d.requests_received}</strong>
            </div>
            <div className="nv-stat">
              <span>Taux de réponse</span>
              <strong>{d.response_rate !== null ? `${d.response_rate} %` : "—"}</strong>
            </div>
            <div className="nv-stat">
              <span>Devis acceptés</span>
              <strong>{d.acceptance_rate !== null ? `${d.acceptance_rate} %` : "—"}</strong>
            </div>
            <div className="nv-stat">
              <span>Locations confirmées</span>
              <strong>{d.rentals_confirmed}</strong>
            </div>
            <div className="nv-stat">
              <span>Montants encaissés (saisis)</span>
              <strong>{fcfa(d.amount_collected) || "0 FCFA"}</strong>
            </div>
          </div>
          <p className="nv-hint">Taux de réponse = demandes sorties de l’état « Nouvelle » ÷ demandes reçues. Devis acceptés = devis acceptés ÷ devis envoyés sur la période. Aucun chiffre estimé.</p>
          <h3>Articles les plus consultés</h3>
          {!d.top_products?.length ? (
            <p className="nv-muted">Pas encore de données.</p>
          ) : (
            <div className="nv-table-wrap">
              <table className="nv-table nv-table-cards">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Vues</th>
                    <th>Ajouts à une demande</th>
                  </tr>
                </thead>
                <tbody>
                  {d.top_products.map((p: any) => (
                    <tr key={p.id}>
                      <td data-label="Article">{p.name}</td>
                      <td data-label="Vues">{p.views || 0}</td>
                      <td data-label="Ajouts">{p.cart_adds || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── Paramètres ─────────────────────────── */

const ROLE_LABELS: Record<string, string> = { owner: "Propriétaire", sales: "Commercial", logistics: "Logistique", reader: "Lecture seule" };
const ACTION_LABELS: Record<string, string> = {
  agency_published: "Vitrine publiée",
  vitrine_changes_published: "Modifications de vitrine publiées",
  vitrine_reverted: "Retour à la version précédente",
  product_created: "Article créé",
  product_deleted: "Article supprimé",
  product_published: "Article publié",
  product_hidden: "Article masqué",
  product_archived: "Article archivé",
  product_draft: "Article remis en brouillon",
  price_changed: "Tarif modifié",
  stock_corrected: "Stock corrigé",
  quote_sent: "Devis envoyé",
  status_changed: "Statut de dossier modifié",
  payment_recorded: "Encaissement enregistré",
  promotion_created: "Promotion créée",
  promotion_updated: "Promotion modifiée",
  category_remapped: "Catégorie remappée",
};

export function RentalSettingsTab({ agency, setAgency, notify, reload }: { agency: any; setAgency: (a: any) => void; notify: Notify; reload: () => Promise<any> }) {
  const [team, setTeam] = useState<any[]>([]);
  const [log, setLog] = useState<any[] | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  useEffect(() => {
    myAgencyApi.team().then((r) => setTeam(r.data.data || [])).catch(() => null);
    myAgencyApi.activity().then((r) => setLog(r.data.data || [])).catch(() => setLog([]));
  }, []);
  const published = agency?.status === "published";

  return (
    <div>
      <h2>Paramètres</h2>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Identité, contacts et zones de livraison</h3>
        <p className="nv-hint">Contacts, ville, zones et spécialités s’appliquent immédiatement. Sur une vitrine publiée, un changement de nom commercial passe par « Publier les modifications » (onglet Ma vitrine).</p>
        <AgencyForm agency={agency} part="A" onSaved={setAgency} />
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Visibilité</h3>
        <p>
          Vitrine : <strong>{published ? "publiée" : "brouillon (non visible)"}</strong>
        </p>
        {missing.length > 0 && <div className="nv-alert nv-alert-warn">À compléter : {missing.join(", ")}</div>}
        <button
          type="button"
          className={`nv-btn ${published ? "nv-btn-outline" : "nv-btn-gold"}`}
          onClick={async () => {
            if (published && !window.confirm("Dépublier la vitrine ? Elle ne sera plus visible ; les demandes en cours restent accessibles ici.")) return;
            try {
              const r = published ? await myAgencyApi.unpublish() : await myAgencyApi.publish();
              notify(true, r.data.message);
              setMissing([]);
              await reload();
            } catch (e: any) {
              if (Array.isArray(e?.response?.data?.missing)) setMissing(e.response.data.missing);
              notify(false, apiError(e));
            }
          }}
        >
          {published ? "Dépublier ma vitrine" : "Publier ma vitrine"}
        </button>
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Notifications et WhatsApp</h3>
        <p>
          Nouvelles demandes et réponses des clients : alerte dans ce tableau de bord et e-mail à <strong>{agency?.email || "votre adresse"}</strong>.
        </p>
        <p className="nv-hint">Les alertes WhatsApp automatiques sont prévues en V2. En attendant, le bouton WhatsApp de chaque dossier ouvre une conversation pré-remplie avec le client.</p>
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Équipe</h3>
        <ul className="nv-list">
          {team.map((m) => (
            <li key={m.id}>
              {[m.first_name, m.last_name].filter(Boolean).join(" ") || m.email} — <strong>{ROLE_LABELS[m.role] || m.role}</strong>
            </li>
          ))}
        </ul>
        <p className="nv-hint">Rôles prévus : propriétaire, commercial, logistique, lecture seule. L’invitation de collaborateurs arrive dans une prochaine version.</p>
      </div>
      <div className="nv-block">
        <h3 style={{ marginTop: 0 }}>Journal des opérations sensibles</h3>
        {!log ? (
          <p className="nv-muted">Chargement…</p>
        ) : !log.length ? (
          <p className="nv-muted">Aucune opération enregistrée.</p>
        ) : (
          <ul className="nv-list" style={{ maxHeight: 320, overflow: "auto" }}>
            {log.slice(0, 60).map((l) => (
              <li key={l.id}>
                <span className="nv-muted" style={{ fontSize: 12 }}>{frDate(l.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} — </span>
                {ACTION_LABELS[l.action] || l.action}
                {l.action === "price_changed" && l.new_value && (
                  <span className="nv-muted">
                    {" "}
                    ({l.old_value?.price != null ? fcfa(l.old_value.price) : "sur devis"} → {l.new_value?.price != null ? fcfa(l.new_value.price) : "sur devis"})
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
